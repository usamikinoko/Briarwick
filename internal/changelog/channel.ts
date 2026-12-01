import { ipcMain } from 'electron'
import { IPC } from '@ipc/contract'
import { loadChangelog } from './changelog'

/** 注册开发日志通道：每次请求都重读文件，改完 update.yaml 刷新页面即可看到。 */
export function registerChangelogChannel(): void {
  ipcMain.handle(IPC.appChangelog, () => loadChangelog())
}
