import type { WindowState } from '@ipc/contract'
import { bridge } from '$lib/bridge'

let fullscreen = $state(true)

function apply(state: WindowState): void {
  fullscreen = state.fullscreen
}

/** 窗口全屏状态，只读；切换走 toggleFullscreen。 */
export const windowState = {
  get fullscreen(): boolean {
    return fullscreen
  },
  toggleFullscreen: async (): Promise<void> => {
    apply(await bridge.window.toggleFullscreen())
  }
}

/**
 * 订阅窗口状态：先查一次当前值，再跟随主进程推送。
 * 返回取消订阅函数，供组件卸载时调用。
 */
export function bindWindowState(): () => void {
  const unsubscribe = bridge.window.onStateChange(apply)
  void bridge.window.getState().then(apply)
  return unsubscribe
}
