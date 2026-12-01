import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import type { LibrarySort, UsageState } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { normalizeDirectory } from '../config/config'

/**
 * 界面状态的落点：userData，而不是仓库根目录。
 *
 * config.yaml 是「用户配置」，要能被分享与备份；这里是「这台机器上
 * 上次看到哪儿」，属于运行时痕迹，混进配置文件只会让每次切页都写盘。
 */
const STATE_FILE = 'ui-state.json'
const WRITE_DELAY_MS = 400
const PAGE_LIMIT = 40

const DEFAULT_STATE: UsageState = {
  page: 'workspace',
  sidebarCollapsed: false,
  imageDir: '',
  cardSize: 2,
  sort: 'name-asc'
}

/** 尺寸档位只有五档，越界一律夹回范围；排列方式不认识就按名称正序。 */
const CARD_SIZES = 5
const SORTS: readonly LibrarySort[] = ['name-asc', 'name-desc', 'count-asc', 'count-desc']

function asCardSize(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_STATE.cardSize
  return Math.min(Math.max(Math.round(value), 0), CARD_SIZES - 1)
}

function asSort(value: unknown): LibrarySort {
  return SORTS.includes(value as LibrarySort) ? (value as LibrarySort) : DEFAULT_STATE.sort
}

let current: UsageState | null = null
let timer: NodeJS.Timeout | null = null
let pending: UsageState | null = null

function statePath(): string {
  return join(app.getPath('userData'), STATE_FILE)
}

/** 逐字段校验：外部文件可能被手改或写到一半，宁可用默认值也不让脏数据进界面。 */
function normalize(raw: unknown): UsageState {
  const source = (raw ?? {}) as Record<string, unknown>
  const page = typeof source.page === 'string' ? source.page.trim().slice(0, PAGE_LIMIT) : ''

  return {
    page: page || DEFAULT_STATE.page,
    sidebarCollapsed: typeof source.sidebarCollapsed === 'boolean' ? source.sidebarCollapsed : false,
    imageDir: normalizeDirectory(source.imageDir),
    cardSize: asCardSize(source.cardSize),
    sort: asSort(source.sort)
  }
}

/** 读取上次退出时的界面状态；文件缺失或损坏时返回默认值。 */
export function readUsageState(): UsageState {
  if (current) return current

  const path = statePath()
  if (!existsSync(path)) {
    current = { ...DEFAULT_STATE }
    return current
  }

  try {
    current = normalize(JSON.parse(readFileSync(path, 'utf8')))
  } catch (error) {
    appLog.warn('state', `界面状态读取失败，改用默认值：${describeError(error)}`)
    current = { ...DEFAULT_STATE }
  }

  return current
}

/**
 * 写入磁盘：先写临时文件再改名。
 *
 * 直接覆盖时若进程被杀，留下的半截 JSON 会让下次启动丢掉全部状态；
 * 改名在同一个分区上是原子的，最差也只是保留上一份。
 */
function flush(): void {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }

  const next = pending
  pending = null
  if (!next) return

  const path = statePath()

  try {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = `${path}.tmp`
    writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
    renameSync(temporary, path)
  } catch (error) {
    appLog.warn('state', `界面状态写入失败：${describeError(error)}`)
    try {
      // 清理可能残留的临时文件，避免下次改名被占用
      if (existsSync(`${path}.tmp`)) unlinkSync(`${path}.tmp`)
    } catch {
      // 清理失败无关紧要，不掩盖上面那条告警
    }
  }
}

/**
 * 记录界面状态。
 *
 * 切页、收起侧边栏都会触发，因此合并成一次延迟写入：
 * 连续操作只落一次盘，退出时再强制刷一次。
 */
export function saveUsageState(input: Partial<UsageState>): UsageState {
  const base = readUsageState()
  current = normalize({ ...base, ...input })
  pending = current

  timer ??= setTimeout(flush, WRITE_DELAY_MS)
  return current
}

/** 退出前调用，把还没落盘的改动写完。 */
export function flushUsageState(): void {
  flush()
}
