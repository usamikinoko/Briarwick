import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { LogEntry, LogLevel, LogReport } from '@ipc/contract'
import { appRootDir } from '../paths/root'

const LOG_DIR = 'logs'
const BUFFER_LIMIT = 500
const MESSAGE_LIMIT = 2000
/** 攒够一批或等够时间再落盘：同步写盘是阻塞操作，一条一写会在高频日志下拖慢主进程。 */
const FLUSH_BATCH = 32
const FLUSH_DELAY_MS = 200

/** 传统四级，由低到高。展示层按这个顺序排复选框。 */
export const LOG_LEVELS: readonly LogLevel[] = ['debug', 'info', 'warn', 'error']

/** 文件名取启动时刻：一次运行对应一个文件，回看时按时间就能对上。 */
const STARTED_AT = new Date()

let seq = 0
let directoryReady = false
let sinkHealthy = true
const buffer: LogEntry[] = []
const listeners = new Set<(entry: LogEntry) => void>()
const pendingLines: string[] = []
let flushTimer: NodeJS.Timeout | null = null

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0')
}

function fileStamp(date: Date): string {
  const stamp = [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds()
  ]
  return `${stamp[0]}${pad(stamp[1])}${pad(stamp[2])}${pad(stamp[3])}${pad(stamp[4])}${pad(stamp[5])}`
}

function clockOf(at: number): string {
  const date = new Date(at)
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  return `${day} ${clock}.${pad(date.getMilliseconds(), 3)}`
}

/** 本次运行对应的日志文件绝对路径，日志页的提示与排障都会用到。 */
export function logFilePath(): string {
  return join(appRootDir(), LOG_DIR, `${fileStamp(STARTED_AT)}.log`)
}

/**
 * 把攒下的行一次性追加到磁盘。
 *
 * 落盘失败只记一次并彻底关掉写入：磁盘满、目录只读都可能发生，
 * 若每条都重试，日志本身会变成新的故障源。
 */
function flushToFile(): void {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  if (!sinkHealthy || pendingLines.length === 0) return

  const payload = pendingLines.join('')
  pendingLines.length = 0

  try {
    if (!directoryReady) {
      mkdirSync(join(appRootDir(), LOG_DIR), { recursive: true })
      directoryReady = true
    }
    appendFileSync(logFilePath(), payload, 'utf8')
  } catch {
    sinkHealthy = false
  }
}

/** 入队而不是立刻写盘；批量到达时可以显著减少文件系统调用次数。 */
function appendToFile(entry: LogEntry): void {
  if (!sinkHealthy) return

  const level = entry.level.toUpperCase().padEnd(5)
  pendingLines.push(`${clockOf(entry.at)} ${level} [${entry.scope}] ${entry.message}\n`)

  if (pendingLines.length >= FLUSH_BATCH) {
    flushToFile()
    return
  }

  if (!flushTimer) {
    flushTimer = setTimeout(flushToFile, FLUSH_DELAY_MS)
    // 只等日志的定时器不该拖住退出流程
    flushTimer.unref?.()
  }
}

/** 退出前调用，把队列里剩下的行写完，最后几条不至于丢掉。 */
export function flushLogs(): void {
  flushToFile()
}

/** 写入一条日志：进内存环形缓冲、落盘、再推给订阅者。 */
export function log(level: LogLevel, scope: string, message: string): LogEntry {
  const entry: LogEntry = { seq: ++seq, at: Date.now(), level, scope, message }

  buffer.push(entry)
  if (buffer.length > BUFFER_LIMIT) buffer.shift()

  appendToFile(entry)
  listeners.forEach((listener) => listener(entry))

  return entry
}

/** 内存中的历史日志，用于渲染层进入页面时的一次性填充。 */
export function snapshotLogs(): readonly LogEntry[] {
  return buffer.slice()
}

/** 订阅后续日志，返回取消订阅函数。 */
export function subscribeLogs(listener: (entry: LogEntry) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * 接收渲染层上报的日志。
 *
 * 跨进程来的数据一律当作不可信输入：等级不在枚举里就降级为 info，
 * 文本截断到上限，避免一条超长异常把文件撑爆。
 */
export function reportLog(input: LogReport): LogEntry {
  const level = LOG_LEVELS.includes(input?.level) ? input.level : 'info'
  const scope = typeof input?.scope === 'string' && input.scope ? input.scope.slice(0, 40) : 'renderer'
  const message = typeof input?.message === 'string' ? input.message.slice(0, MESSAGE_LIMIT) : ''

  return log(level, scope, message || '(空日志)')
}

/** 把异常压成一行文本，堆栈只取首行，落盘时不会被多行撑乱节奏。 */
export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.stack?.split('\n')[0] ?? `${error.name}: ${error.message}`
  }
  return typeof error === 'string' ? error : JSON.stringify(error)
}

/** 按等级分好的快捷方法，调用处只关心「谁、说了什么」。 */
export const appLog = {
  debug: (scope: string, message: string): LogEntry => log('debug', scope, message),
  info: (scope: string, message: string): LogEntry => log('info', scope, message),
  warn: (scope: string, message: string): LogEntry => log('warn', scope, message),
  error: (scope: string, message: string): LogEntry => log('error', scope, message)
}
