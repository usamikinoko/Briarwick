import { app, BrowserWindow } from 'electron'
import type { AppConfig } from '@ipc/contract'
import { registerChangelogChannel } from '../changelog/channel'
import { registerConfigChannel } from '../config/channel'
import { loadAppConfig } from '../config/config'
import { registerLibraryChannel } from '../library/channel'
import { serveMedia } from '../library/protocol'
import { prepareThumbnailCache } from '../library/thumbnails'
import { registerLogChannel } from '../logging/channel'
import { appLog, describeError, flushLogs, logFilePath } from '../logging/logger'
import { registerMemoryChannel } from '../metrics/memory'
import { appRootDir } from '../paths/root'
import { applySessionTuning } from '../perf/tuning'
import { registerUsageChannel } from '../state/channel'
import { flushUsageState } from '../state/state'
import { registerSyncChannel } from '../sync/channel'
import { registerWindowControls } from '../window/controls'
import { createMainWindow } from '../window/create'

const APP_USER_MODEL_ID = 'com.briarwick.app'

/** 已有窗口时把它拉到前台；没有窗口（macOS 点 Dock 图标）则新建。 */
function focusOrCreateWindow(config: AppConfig): void {
  const [existing] = BrowserWindow.getAllWindows()
  if (!existing) {
    createMainWindow(config)
    return
  }

  if (existing.isMinimized()) existing.restore()
  existing.focus()
}

/**
 * 兜住两类未捕获异常。
 *
 * 只记录不拦截：Electron 的默认行为（打印并退出）保持不变，
 * 区别在于崩掉的原因会留在 logs 里，而不是随控制台一起消失。
 */
function guardProcess(): void {
  process.on('uncaughtException', (error) => {
    appLog.error('process', `未捕获异常：${describeError(error)}`)
  })
  process.on('unhandledRejection', (reason) => {
    appLog.error('process', `未处理的 Promise 拒绝：${describeError(reason)}`)
  })
}

/** 应用入口：读配置、装配通道、创建窗口、托管生命周期。 */
export function bootstrap(): void {
  // 日志通道必须最先就位，后面每一步都能被记下来
  registerLogChannel()
  guardProcess()

  const config = loadAppConfig()
  appLog.info('boot', `${config.name} ${config.version} 启动`)
  appLog.info('boot', `应用根目录 ${appRootDir()}`)
  appLog.info('log', `本次日志 ${logFilePath()}`)

  app.setAppUserModelId(APP_USER_MODEL_ID)
  app.setName(config.name)

  app.on('second-instance', () => {
    appLog.warn('boot', '检测到重复启动，聚焦已有窗口')
    focusOrCreateWindow(config)
  })

  app.on('window-all-closed', () => {
    appLog.info('boot', '窗口已全部关闭')
    if (process.platform !== 'darwin') app.quit()
  })

  // 退出前把两个写盘队列清空：批量写入省了调用，但不能因此丢掉最后几条
  app.on('before-quit', () => {
    flushUsageState()
    flushLogs()
  })

  void app.whenReady().then(() => {
    applySessionTuning()
    serveMedia()
    prepareThumbnailCache()

    registerWindowControls()
    registerMemoryChannel()
    registerConfigChannel()
    registerChangelogChannel()
    registerUsageChannel()
    registerLibraryChannel()
    registerSyncChannel()

    createMainWindow(config)
    app.on('activate', () => focusOrCreateWindow(config))
  })
}
