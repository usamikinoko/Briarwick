import { dirname } from 'node:path'
import { app } from 'electron'

/**
 * 应用根目录：配置文件与开发日志都放在这里。
 *
 * 开发期取仓库根，打包后取 exe 所在目录，
 * 用户可以直接用记事本改 config.yaml，不必进安装目录翻 asar。
 */
export function appRootDir(): string {
  return app.isPackaged ? dirname(app.getPath('exe')) : app.getAppPath()
}
