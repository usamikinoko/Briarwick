/**
 * 输入与确认对话框的全局调度。
 *
 * 用一个 Promise 换取调用处的线性写法：`const name = await askName(...)`，
 * 不用为了一个改名框在组件之间层层传 open 与回调。
 */

export interface NameRequest {
  readonly title: string
  /** 输入框初始值；重命名时带上原名，用户只改需要改的部分。 */
  readonly initial?: string
  readonly confirmText?: string
  readonly placeholder?: string
}

export interface ConfirmRequest {
  readonly title: string
  readonly message: string
  readonly confirmText?: string
  readonly danger?: boolean
}

/** 体积超限时的三态选择：放弃、压缩，或点外部关闭（等价放弃）。 */
export interface CompressRequest {
  readonly title: string
  readonly message: string
}

interface PendingName {
  readonly request: NameRequest
  readonly settle: (value: string | null) => void
}

interface PendingConfirm {
  readonly request: ConfirmRequest
  readonly settle: (value: boolean) => void
}

interface PendingCompress {
  readonly request: CompressRequest
  readonly settle: (value: 'compress' | 'abort') => void
}

let nameState = $state<PendingName | null>(null)
let confirmState = $state<PendingConfirm | null>(null)
let compressState = $state<PendingCompress | null>(null)

export const dialogs = {
  get name(): NameRequest | null {
    return nameState?.request ?? null
  },
  get confirm(): ConfirmRequest | null {
    return confirmState?.request ?? null
  },
  get compress(): CompressRequest | null {
    return compressState?.request ?? null
  }
}

/** 文本框：确认返回输入内容，取消或 Esc 返回 null。 */
export function askName(request: NameRequest): Promise<string | null> {
  nameState?.settle(null)
  return new Promise((resolve) => {
    nameState = { request, settle: resolve }
  })
}

export function resolveName(value: string | null): void {
  nameState?.settle(value)
  nameState = null
}

/** 二次确认：确认返回 true，取消返回 false。 */
export function askConfirm(request: ConfirmRequest): Promise<boolean> {
  confirmState?.settle(false)
  return new Promise((resolve) => {
    confirmState = { request, settle: resolve }
  })
}

export function resolveConfirm(value: boolean): void {
  confirmState?.settle(value)
  confirmState = null
}

/** 体积超限询问：压缩返回 'compress'，放弃或关闭返回 'abort'。 */
export function askCompress(request: CompressRequest): Promise<'compress' | 'abort'> {
  compressState?.settle('abort')
  return new Promise((resolve) => {
    compressState = { request, settle: resolve }
  })
}

export function resolveCompress(value: 'compress' | 'abort'): void {
  compressState?.settle(value)
  compressState = null
}
