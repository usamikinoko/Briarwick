import { BrowserWindow, ipcMain } from 'electron'
import { IPC, type AppConfig, type AppConfigPatch } from '@ipc/contract'
import { describeError } from '../logging/logger'
import { loadAppConfig, saveAppConfig } from './config'

/** 配置改动后通知所有窗口：设置页保存完成，图像管理页据此重新加载。 */
function broadcast(config: AppConfig): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    if (!window.isDestroyed()) window.webContents.send(IPC.appConfigChanged, config)
  })
}

/** 注册配置通道：读取 + 写回，写回成功后广播新配置。 */
export function registerConfigChannel(): void {
  ipcMain.handle(IPC.appConfig, () => loadAppConfig())

  ipcMain.handle(IPC.appConfigUpdate, (_event, patch: AppConfigPatch): AppConfig => {
    try {
      const config = saveAppConfig(patch ?? {})
      broadcast(config)
      return config
    } catch (error) {
      throw new Error(`配置写入失败：${describeError(error)}`)
    }
  })
}
