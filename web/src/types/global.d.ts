import type { BriarwickBridge } from '@ipc/contract'

declare global {
  interface Window {
    /** 由预加载脚本注入；在浏览器里预览界面时为空。 */
    readonly briarwick?: BriarwickBridge
  }
}

export {}
