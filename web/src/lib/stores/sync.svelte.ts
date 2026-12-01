import type { SyncErrorCode, SyncProgress, SyncResult } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { pushMessage, updateMessage } from '$lib/stores/message.svelte'
import { formatFileSize } from '$lib/utils/format'

/**
 * 同步到 COS 的界面侧状态。
 *
 * 过程本身在主进程里跑，这里只做两件事：把进度翻译成一句人话，
 * 以及维护那条「计时计数」的消息 —— 跑的时候常驻，结束后改期 4 秒。
 */

let running = $state(false)
let progress = $state<SyncProgress | null>(null)

const ERROR_TEXT: Record<SyncErrorCode, string> = {
  'no-root': '还没有设置图像资源目录',
  'missing-root': '图像资源目录不存在或无法访问',
  'not-configured': 'COS 参数不完整，请先在设置页补齐',
  auth: '密钥或存储桶不正确，请检查设置里的 COS 参数',
  network: '连不上 COS，检查网络后重试',
  guard: '拟删除的对象超过保护阈值，已中止',
  canceled: '已中止同步',
  failed: '同步失败'
}

export const sync = {
  get running(): boolean {
    return running
  },
  get progress(): SyncProgress | null {
    return progress
  }
}

/** 进度 → 两行文案：第一行是计数，第二行是体积与当前文件。 */
function describe(state: SyncProgress): string {
  switch (state.phase) {
    case 'scanning':
      return '正在扫描本地图库…'
    case 'listing':
      return `正在读取远端对象…${state.skipped > 0 ? `（已跳过 ${state.skipped} 张超限图像）` : ''}`
    case 'uploading': {
      const counts = `已传 ${state.done}/${state.total} · 跳过 ${state.skipped}${state.failed > 0 ? ` · 失败 ${state.failed}` : ''}`
      const volume = `${formatFileSize(state.bytesDone)} / ${formatFileSize(state.bytesTotal)}`
      return state.current ? `${counts}\n${volume} · ${state.current}` : `${counts}\n${volume}`
    }
    case 'deleting':
      return `正在清理远端多余对象 ${state.done}/${state.total}…`
    case 'done':
      return '远端已与本地图库对齐'
    default:
      return ''
  }
}

function resultText(result: SyncResult): string {
  if (!result.ok) {
    const reason = result.code ? (ERROR_TEXT[result.code] ?? '同步失败') : '同步失败'
    return result.detail ? `${reason}\n${result.detail}` : reason
  }

  const parts = [`${result.uploaded} 张已上传`, `${result.skipped} 张未变`]
  if (result.deleted > 0) parts.push(`${result.deleted} 个远端对象已删除`)
  if (result.failed > 0) parts.push(`${result.failed} 张失败`)
  parts.push(formatFileSize(result.bytes))
  return parts.join(' · ')
}

/** 点一下同步按钮走完整流程：常驻消息 → 实时进度 → 4 秒后自动消失。 */
export async function startSync(): Promise<void> {
  if (running) return

  running = true
  progress = null

  const id = pushMessage({
    title: '同步到 COS',
    description: '正在准备…',
    tone: 'info',
    duration: 0,
    timing: true
  })

  const release = bridge.sync.onProgress((next) => {
    progress = next
    updateMessage(id, {
      description: describe(next),
      // 只有进入上传阶段才有确定的分子分母，其余阶段让进度条空着
      progress: next.phase === 'uploading' || next.phase === 'deleting'
        ? next.total > 0
          ? Math.min(next.done / next.total, 1)
          : null
        : null
    })
  })

  try {
    const result = await bridge.sync.start()
    const ok = result.ok

    updateMessage(id, {
      title: ok ? '同步完成' : result.code === 'canceled' ? '同步已中止' : '同步未完成',
      description: resultText(result),
      tone: ok ? 'success' : result.code === 'canceled' ? 'info' : 'error',
      progress: null,
      timing: false,
      duration: 4000
    })
  } catch (error) {
    updateMessage(id, {
      title: '同步未完成',
      description: error instanceof Error ? error.message : '同步失败',
      tone: 'error',
      progress: null,
      timing: false,
      duration: 4000
    })
  } finally {
    release()
    running = false
  }
}

/** 中止只发个请求，界面等主进程的最终结果再收尾。 */
export function cancelSync(): void {
  if (!running) return
  bridge.sync.cancel()
}
