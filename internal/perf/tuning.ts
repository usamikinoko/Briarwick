import { app, session } from 'electron'
import { appLog } from '../logging/logger'

/**
 * 运行时瘦身。
 *
 * 这里只动两样东西：与本应用无关的 Chromium 子系统（媒体键、媒体会话、
 * 投屏），以及浏览器自带的拼写检查。它们每个都会拉起常驻线程或后台轮询，
 * 关掉之后界面与交互完全不受影响，省下的却是实打实的常驻内存与 CPU。
 */
const DISABLED_FEATURES = [
  'HardwareMediaKeyHandling',
  'MediaSessionService',
  'GlobalMediaControls',
  'MediaRouter'
]

/** 必须在 app ready 之前调用，命令行开关只在进程启动阶段生效。 */
export function applyCommandLineTuning(): void {
  app.commandLine.appendSwitch('disable-features', DISABLED_FEATURES.join(','))
}

/** ready 之后才能拿到的会话级开关。 */
export function applySessionTuning(): void {
  try {
    session.defaultSession.setSpellCheckerEnabled(false)
  } catch (error) {
    appLog.warn('perf', `关闭拼写检查失败：${String(error)}`)
  }
}
