import { BrowserWindow, ipcMain, type IpcMainEvent } from 'electron'
import { IPC, type LogEntry, type LogReport } from '@ipc/contract'
import { reportLog, snapshotLogs, subscribeLogs } from './logger'

/**
 * 一条日志广播给所有窗口。
 *
 * 主进程不维护「谁在听」：窗口可能还没加载完，也可能已经关闭，
 * 发送失败静默丢弃，渲染层进来时用快照补齐即可。
 */
function broadcast(entry: LogEntry): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    if (!window.isDestroyed()) window.webContents.send(IPC.logStream, entry)
  })
}

/** 注册日志通道：快照、上报、增量推送三条路径。 */
export function registerLogChannel(): void {
  ipcMain.handle(IPC.logSnapshot, () => snapshotLogs())

  ipcMain.on(IPC.logAppend, (_event: IpcMainEvent, input: LogReport) => {
    reportLog(input)
  })

  subscribeLogs(broadcast)
}
