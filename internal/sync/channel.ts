import { BrowserWindow, ipcMain } from 'electron'
import { IPC, type SyncProgress, type SyncResult } from '@ipc/contract'
import { loadAppConfig } from '../config/config'
import { appLog } from '../logging/logger'
import { syncLibrary } from './engine'

/** 同一时刻只允许一次同步：两次全量上传撞在一起只会互相拖慢并重复计费。 */
let running: Promise<SyncResult> | null = null
let cancelRequested = false

/** 进度推给所有窗口；窗口关掉时静默跳过，不让推送失败打断同步本身。 */
function broadcast(progress: SyncProgress): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    if (!window.isDestroyed()) window.webContents.send(IPC.syncProgress, progress)
  })
}

/** 注册同步通道：开始、中止，以及单向的进度流。 */
export function registerSyncChannel(): void {
  ipcMain.handle(IPC.syncStart, (): Promise<SyncResult> => {
    if (running) {
      appLog.warn('sync', '已有同步在进行，本次请求复用在途结果')
      return running
    }

    cancelRequested = false
    const task = syncLibrary(loadAppConfig().sync, {
      report: broadcast,
      canceled: () => cancelRequested
    })

    running = task.finally(() => {
      running = null
      cancelRequested = false
    })

    return running
  })

  ipcMain.on(IPC.syncCancel, () => {
    if (!running) return
    cancelRequested = true
    appLog.info('sync', '收到中止请求，等待当前批次收尾')
  })
}
