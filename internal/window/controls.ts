import { BrowserWindow, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { IPC, type WindowState } from '@ipc/contract'
import { readWindowState } from './state'

type IpcSender = IpcMainEvent | IpcMainInvokeEvent

/** 从事件来源反查它所属的窗口，避免全局单例假设。 */
function windowOf(event: IpcSender): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender)
}

/** 注册标题栏需要的窗口控制通道。 */
export function registerWindowControls(): void {
  ipcMain.on(IPC.windowMinimize, (event) => {
    windowOf(event)?.minimize()
  })

  ipcMain.on(IPC.windowClose, (event) => {
    windowOf(event)?.close()
  })

  ipcMain.handle(IPC.windowGetState, (event) => readWindowState(windowOf(event)))

  ipcMain.handle(IPC.windowToggleFullscreen, (event): WindowState => {
    const window = windowOf(event)
    if (!window) return { fullscreen: false }

    window.setFullScreen(!window.isFullScreen())
    return readWindowState(window)
  })
}
