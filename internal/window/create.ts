import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import { is, optimizer } from '@electron-toolkit/utils'
import type { AppConfig } from '@ipc/contract'
import { appLog } from '../logging/logger'
import { publishWindowState } from './state'

/** 与渲染层 --background 保持一致，避免首帧闪白。 */
const BACKGROUND_COLOR = '#f4f5f7'

function createWindow(config: AppConfig): BrowserWindow {
  return new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    show: false,
    frame: false,
    title: config.name,
    backgroundColor: BACKGROUND_COLOR,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      // 窗口被遮挡或最小化时让 Chromium 主动降频，这是最省事的一档节能
      backgroundThrottling: true,
      // 生产环境不留调试入口，少一个长期驻留的调试代理
      devTools: is.dev
    }
  })
}

/** 开发环境连 Vite 服务，生产环境加载打包好的静态文件。 */
function loadRenderer(window: BrowserWindow): void {
  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && devServerUrl) {
    void window.loadURL(devServerUrl)
    return
  }
  void window.loadFile(join(__dirname, '../renderer/index.html'))
}

/** 同一份文档内的跳转（刷新、锚点）不算离开应用，应当放行。 */
function isSameDocument(target: string, current: string): boolean {
  try {
    const next = new URL(target)
    const self = new URL(current)
    return next.origin === self.origin && next.pathname === self.pathname
  } catch {
    return false
  }
}

/** 外链交给系统浏览器，窗口本身不承担导航。 */
function lockNavigation(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  window.webContents.on('will-navigate', (event, url) => {
    const current = window.webContents.getURL()
    if (isSameDocument(url, current)) return

    event.preventDefault()
    appLog.warn('window', `拦截窗口内跳转：${url}`)
    if (/^https?:/i.test(url)) void shell.openExternal(url)
  })
}

/**
 * 创建主窗口：无系统边框、自绘标题栏与状态栏。
 *
 * 启动形态由 config.yaml 的 window.maximize 决定，默认最大化——
 * 最大化只占满工作区，系统任务栏仍然可见可点，区别于全屏。
 */
export function createMainWindow(config: AppConfig): BrowserWindow {
  const window = createWindow(config)

  window.removeMenu()
  publishWindowState(window)
  optimizer.watchWindowShortcuts(window)
  lockNavigation(window)

  appLog.info('window', `主窗口已创建，启动形态 ${config.window.maximize ? '最大化' : '窗口化'}`)

  window.webContents.once('did-finish-load', () => {
    appLog.info('window', '渲染层已加载')
  })

  window.once('ready-to-show', () => {
    if (config.window.maximize) window.maximize()
    window.show()
    appLog.debug('window', `窗口已显示 ${window.getSize().join('×')}`)
  })

  loadRenderer(window)
  return window
}
