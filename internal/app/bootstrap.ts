import { app, BrowserWindow } from 'electron'
import { registerMemoryChannel } from '../metrics/memory'
import { registerWindowControls } from '../window/controls'
import { createMainWindow } from '../window/create'

const APP_USER_MODEL_ID = 'com.briarwick.app'

/** 已有窗口时把它拉到前台；没有窗口（macOS 点 Dock 图标）则新建。 */
function focusOrCreateWindow(): void {
  const [existing] = BrowserWindow.getAllWindows()
  if (!existing) {
    createMainWindow()
    return
  }

  if (existing.isMinimized()) existing.restore()
  existing.focus()
}

/** 应用入口：装配通道、创建窗口、托管生命周期。 */
export function bootstrap(): void {
  app.setAppUserModelId(APP_USER_MODEL_ID)

  app.on('second-instance', () => focusOrCreateWindow())
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  void app.whenReady().then(() => {
    registerWindowControls()
    registerMemoryChannel()
    createMainWindow()
    app.on('activate', () => focusOrCreateWindow())
  })
}
