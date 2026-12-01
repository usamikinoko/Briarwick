import type { AppConfig, AppConfigPatch, CosSyncConfig } from '@ipc/contract'
import { bridge } from '$lib/bridge'

/** 与 config.example.yaml 一致：配置读不到时界面仍有完整的名称与版本。 */
const FALLBACK: AppConfig = {
  name: 'Briarwick',
  version: '0.0.1',
  window: { maximize: true },
  image: { rootDir: '', maxUploadBytes: 2 * 1024 * 1024 },
  sync: {
    endpoint: '',
    region: '',
    bucket: '',
    accessKeyId: '',
    secretAccessKey: '',
    remotePrefix: '',
    forcePathStyle: false,
    generateFolderObject: false,
    concurrency: 5,
    skipSizeLargerThan: -1,
    deleteRemote: false,
    protectModifyPercentage: 100
  }
}

let current = $state<AppConfig>(FALLBACK)

/** 生效中的配置：名称、版本、图像资源目录、COS 同步参数。 */
export const appConfig = {
  get name(): string {
    return current.name
  },
  get version(): string {
    return current.version
  },
  get maximize(): boolean {
    return current.window.maximize
  },
  get imageRoot(): string {
    return current.image.rootDir
  },
  get maxUploadBytes(): number {
    return current.image.maxUploadBytes
  },
  get sync(): CosSyncConfig {
    return current.sync
  }
}

/**
 * 取一次配置，并订阅后续变化。
 *
 * 设置页保存后主进程会广播新配置，图库据此重新加载，不必重启应用；
 * 失败就保持兜底值，不让界面因为我们读不到文件而空着。
 */
export async function bindAppConfig(): Promise<void> {
  bridge.app.onConfigChange((config) => {
    current = config
  })

  try {
    current = await bridge.app.getConfig()
  } catch {
    // 保持兜底值
  }
}

/** 写回设置；失败时抛出，由调用方决定怎么提示。 */
export async function saveAppConfig(patch: AppConfigPatch): Promise<void> {
  current = await bridge.app.updateConfig(patch)
}
