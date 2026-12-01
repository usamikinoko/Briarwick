import { ipcMain } from 'electron'
import { IPC } from '@ipc/contract'
import { loadAppConfig } from './config'

/** 注册配置读取通道：渲染层只在启动时取一次，改配置重启生效。 */
export function registerConfigChannel(): void {
  ipcMain.handle(IPC.appConfig, () => loadAppConfig())
}
