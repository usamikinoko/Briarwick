import type { LogEntry, LogLevel } from '@ipc/contract'
import { bridge } from '$lib/bridge'

/** 渲染层最多保留的行数：日志是流，界面只承担可读的一段窗口。 */
const RENDER_LIMIT = 800

export type LogFeedStatus = 'idle' | 'loading' | 'ready' | 'error'

let entries = $state<LogEntry[]>([])
let status = $state<LogFeedStatus>('idle')
let activeLevels = $state<ReadonlySet<LogLevel>>(new Set())

/** 按序号去重合并：快照与增量推送可能在时间上重叠。 */
function mergeBySeq(first: readonly LogEntry[], second: readonly LogEntry[]): LogEntry[] {
  const unique = new Map<number, LogEntry>()
  ;[...first, ...second].forEach((entry) => unique.set(entry.seq, entry))
  return [...unique.values()].sort((left, right) => left.seq - right.seq)
}

function trim(list: LogEntry[]): LogEntry[] {
  return list.length > RENDER_LIMIT ? list.slice(-RENDER_LIMIT) : list
}

/** 当前运行日志，来自主进程的环形缓冲与实时推送。 */
export const logFeed = {
  get entries(): readonly LogEntry[] {
    return entries
  },
  get status(): LogFeedStatus {
    return status
  },
  get activeLevels(): ReadonlySet<LogLevel> {
    return activeLevels
  },
  /** 空集合代表不筛选：一个都不勾选时展示全部等级。 */
  get visible(): readonly LogEntry[] {
    return activeLevels.size === 0
      ? entries
      : entries.filter((entry) => activeLevels.has(entry.level))
  },
  get visibleCount(): number {
    return this.visible.length
  }
}

/** 勾选或取消一个等级，其余等级的选择保持不变。 */
export function toggleLevel(level: LogLevel): void {
  const next = new Set(activeLevels)
  if (next.has(level)) next.delete(level)
  else next.add(level)
  activeLevels = next
}

/**
 * 进入日志页时建立订阅：先取一次历史快照，再持续接收增量。
 *
 * 订阅与页面同生命周期，返回的释放函数交给 onMount 的清理逻辑，
 * 反复切页也不会叠加监听。
 */
export function bindLogFeed(): () => void {
  let disposed = false
  status = 'loading'

  const release = bridge.logs.onEntry((entry) => {
    if (disposed) return
    entries = trim([...entries, entry])
  })

  void bridge.logs
    .read()
    .then((snapshot) => {
      if (disposed) return
      entries = trim(mergeBySeq(snapshot, entries))
      status = 'ready'
    })
    .catch(() => {
      if (!disposed) status = 'error'
    })

  return () => {
    disposed = true
    release()
  }
}
