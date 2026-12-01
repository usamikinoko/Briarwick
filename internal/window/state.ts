import type { BrowserWindow } from 'electron'
import { IPC, type WindowState } from '@ipc/contract'

/** 读取窗口当前状态，窗口已销毁时退回窗口化。 */
export function readWindowState(window: BrowserWindow | null): WindowState {
  return { fullscreen: window?.isFullScreen() ?? false }
}

/**
 * 把窗口状态的变化推给渲染层。
 *
 * 全屏可能由系统快捷键、任务栏等外部途径触发，
 * 只依赖调用方返回值会漏掉这些情况，所以这里监听原生事件。
 */
export function publishWindowState(window: BrowserWindow): void {
  const send = (): void => {
    if (window.isDestroyed()) return
    window.webContents.send(IPC.windowStateChanged, readWindowState(window))
  }

  window.on('enter-full-screen', send)
  window.on('leave-full-screen', send)
}
