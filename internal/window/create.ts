import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import { is, optimizer } from '@electron-toolkit/utils'
import { publishWindowState } from './state'

/** 与渲染层 --background 保持一致，避免首帧闪白。 */
const BACKGROUND_COLOR = '#0b0d12'

function createWindow(): BrowserWindow {
  return new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    show: false,
    frame: false,
    title: 'Briarwick',
    backgroundColor: BACKGROUND_COLOR,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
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

/** 外链交给系统浏览器，窗口本身不承担导航。 */
function lockNavigation(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  window.webContents.on('will-navigate', (event, url) => {
    event.preventDefault()
    void shell.openExternal(url)
  })
}

/** 创建主窗口：无系统边框、默认全屏、自绘标题栏与状态栏。 */
export function createMainWindow(): BrowserWindow {
  const window = createWindow()

  window.removeMenu()
  publishWindowState(window)
  optimizer.watchWindowShortcuts(window)
  lockNavigation(window)

  window.once('ready-to-show', () => {
    window.setFullScreen(true)
    window.show()
  })

  loadRenderer(window)
  return window
}
