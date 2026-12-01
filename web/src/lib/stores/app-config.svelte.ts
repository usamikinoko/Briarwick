import type { AppConfig } from '@ipc/contract'
import { bridge } from '$lib/bridge'

/** 与 config.example.yaml 一致：配置读不到时界面仍有完整的名称与版本。 */
const FALLBACK: AppConfig = {
  name: 'Briarwick',
  version: '0.0.1',
  window: { maximize: true }
}

let current = $state<AppConfig>(FALLBACK)

/** 启动配置，只读；改 config.yaml 后重启应用生效。 */
export const appConfig = {
  get name(): string {
    return current.name
  },
  get version(): string {
    return current.version
  },
  get maximize(): boolean {
    return current.window.maximize
  }
}

/** 取一次配置。失败就保持兜底值，不让界面因为我们读不到文件而空着。 */
export async function bindAppConfig(): Promise<void> {
  try {
    current = await bridge.app.getConfig()
  } catch {
    return
  }
}
