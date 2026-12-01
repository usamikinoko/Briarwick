import { ipcMain } from 'electron'
import { IPC, type UsageState } from '@ipc/contract'
import { readUsageState, saveUsageState } from './state'

/** 注册界面状态通道：启动时读一次，之后渲染层按需提交改动。 */
export function registerUsageChannel(): void {
  ipcMain.handle(IPC.usageRead, () => readUsageState())

  ipcMain.on(IPC.usageSave, (_event, state: Partial<UsageState>) => {
    saveUsageState(state ?? {})
  })
}
