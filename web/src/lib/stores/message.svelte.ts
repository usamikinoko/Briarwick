/**
 * 全局消息队列。
 *
 * 默认从右下角浮出，先进先出，每条停留 4 秒；底部进度条与停留时间同源，
 * 用户看到的就是「还剩多久」，而不是一根装饰性的动画。
 *
 * 长任务（比如同步）用 duration: 0 挂住不放，进度条改由外部喂值；
 * 任务结束后再改期到 4 秒，让它走完最后一段倒计时自行销毁。
 */

export type MessageTone = 'info' | 'success' | 'error'

export interface MessageInput {
  readonly title: string
  /** 补充说明，可换行；太长时组件会截断而不是把窗口撑开。 */
  readonly description?: string
  readonly tone?: MessageTone
  /** 自动消失的毫秒数；0 表示常驻，直到显式关闭或改期。 */
  readonly duration?: number
  /** 0..1 的确定进度；null 表示用倒计时条。 */
  readonly progress?: number | null
  /** 显示实时计时，用于「计时计数」这类过程提示。 */
  readonly timing?: boolean
}

export interface MessageItem {
  readonly id: number
  readonly title: string
  readonly description: string
  readonly tone: MessageTone
  readonly duration: number
  readonly progress: number | null
  readonly timing: boolean
  /** 已存在多久（毫秒），由内部计时器推进。 */
  readonly elapsed: number
  /** 已进入退场：先收起高度与淡出，动画结束才真正从队列移除。 */
  readonly leaving: boolean
}

/** 右下角同时最多堆四条：再多就会盖住内容区，也看不清哪条是哪条。 */
const MAX_VISIBLE = 4

const DEFAULT_DURATION = 4000

const TICK_MS = 200

/** 退场动画时长，与组件里的 transition 保持一致。 */
const EXIT_MS = 200

let items = $state<MessageItem[]>([])
let sequence = 0

const timers = new Map<number, ReturnType<typeof setTimeout>>()
const tickers = new Map<number, ReturnType<typeof setInterval>>()

function clearTimer(id: number): void {
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)
}

function clearTicker(id: number): void {
  const ticker = tickers.get(id)
  if (ticker) clearInterval(ticker)
  tickers.delete(id)
}

function patch(id: number, next: Partial<MessageItem>): void {
  items = items.map((item) => (item.id === id ? { ...item, ...next } : item))
}

/** 到期自动移除；duration <= 0 时什么也不做，靠调用方显式关闭。 */
function schedule(id: number, duration: number): void {
  clearTimer(id)
  if (duration <= 0) return
  timers.set(
    id,
    setTimeout(() => dismissMessage(id), duration)
  )
}

function startTicker(id: number, since: number): void {
  clearTicker(id)
  tickers.set(
    id,
    setInterval(() => {
      patch(id, { elapsed: Date.now() - since })
    }, TICK_MS)
  )
}

/** 当前队列，顺序即渲染顺序：越靠后越新，堆叠时排在最下面。 */
export const messages = {
  get items(): MessageItem[] {
    return items
  },
  get count(): number {
    return items.length
  }
}

/** 追加一条消息，返回它的 id；后续更新与关闭都用这个 id。 */
export function pushMessage(input: MessageInput): number {
  sequence += 1
  const id = sequence
  const duration = input.duration ?? DEFAULT_DURATION

  const item: MessageItem = {
    id,
    title: input.title,
    description: input.description ?? '',
    tone: input.tone ?? 'info',
    duration,
    progress: input.progress ?? null,
    timing: input.timing ?? false,
    elapsed: 0,
    leaving: false
  }

  // 满员时让最早的一条先退场：它是队列头，本来就该先走
  const oldest = items.find((entry) => !entry.leaving)
  if (items.length >= MAX_VISIBLE && oldest) dismissMessage(oldest.id)

  items = [...items, item]
  schedule(id, duration)
  if (item.timing) startTicker(id, Date.now())
  return id
}

/** 更新一条消息；把 duration 从 0 改成正数就等于「从现在开始倒计时」。 */
export function updateMessage(id: number, next: Partial<MessageInput>): void {
  const current = items.find((item) => item.id === id)
  if (!current) return

  patch(id, {
    ...(next.title !== undefined ? { title: next.title } : {}),
    ...(next.description !== undefined ? { description: next.description } : {}),
    ...(next.tone !== undefined ? { tone: next.tone } : {}),
    ...(next.progress !== undefined ? { progress: next.progress } : {}),
    ...(next.timing !== undefined ? { timing: next.timing } : {})
  })

  if (next.timing === false) clearTicker(id)
  if (next.timing === true && !tickers.has(id)) startTicker(id, Date.now() - current.elapsed)

  if (next.duration !== undefined) {
    patch(id, { duration: next.duration })
    schedule(id, next.duration)
  }
}

/**
 * 关闭一条消息。
 *
 * 先标记退场让高度收起来、卡片淡出，动画结束再真正出队 —— 这样它下面的
 * 卡片是被「推」回去的，而不是瞬间跳一格。
 */
export function dismissMessage(id: number): void {
  const item = items.find((entry) => entry.id === id)
  if (!item || item.leaving) return

  clearTimer(id)
  clearTicker(id)
  items = items.map((entry) => (entry.id === id ? { ...entry, leaving: true } : entry))

  setTimeout(() => {
    items = items.filter((entry) => entry.id !== id)
  }, EXIT_MS)
}

/** 一次清空，页面卸载或需要重置时用。 */
export function clearMessages(): void {
  items.forEach((item) => {
    clearTimer(item.id)
    clearTicker(item.id)
  })
  items = []
}
