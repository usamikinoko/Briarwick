import type {
  AppConfig,
  AppConfigPatch,
  BriarwickBridge,
  ChangelogDay,
  LibraryOutcome,
  LogEntry,
  LogLevel,
  MemorySnapshot,
  SyncProgress,
  SyncResult,
  UsageState,
  WindowState
} from '@ipc/contract'

const MEGABYTE = 1024 * 1024
const BASELINE_BYTES = 196 * MEGABYTE
const FLOOR_BYTES = 128 * MEGABYTE
const CEILING_BYTES = 420 * MEGABYTE
const LOG_LIMIT = 200

const PREVIEW_CONFIG: AppConfig = {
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

/** 预览环境的两条示例记录：真实内容始终来自根目录的 update.yaml。 */
const PREVIEW_CHANGELOG: readonly ChangelogDay[] = [
  {
    date: '2026-12-01',
    items: [
      { time: '12:41', tag: '文档', text: '浏览器预览时显示这份样例，Electron 内读的是 update.yaml。' },
      { time: '12:41', tag: '新增', text: '开发日志页用垂直时间线渲染，标签按类型着色。' }
    ]
  }
]

/** 模拟日志的种子，让日志页在没有主进程时也有内容可看。 */
const PREVIEW_LOGS: readonly [LogLevel, string, string][] = [
  ['info', 'boot', 'Briarwick 0.0.1 启动（浏览器预览）'],
  ['debug', 'config', '读取 config.yaml，窗口形态取默认值'],
  ['info', 'window', '主窗口已创建，启动形态最大化'],
  ['warn', 'changelog', 'update.yaml 缺一个 time 字段，已跳过该条'],
  ['info', 'window', '渲染层已加载'],
  ['error', 'renderer', '示例错误行：用于检查错误等级的红底与左侧标线'],
  ['debug', 'bridge', '预览桥已接管 window.briarwick']
]

const LIVE_LOGS: readonly [LogLevel, string, string][] = [
  ['debug', 'metrics', '采样一次内存占用'],
  ['info', 'window', '窗口状态同步完成'],
  ['warn', 'config', '配置项缺失，按默认值继续'],
  ['info', 'bridge', '渲染层上报一条日志']
]

/**
 * 浏览器预览用的桥实现。
 *
 * 用 `pnpm dev` 打开 Vite 地址调界面时没有 Electron 运行时，
 * 这里给出可交互的等价实现，让窗口按钮、内存读数与日志页仍能演示。
 */
export function createMockBridge(): BriarwickBridge {
  const listeners = new Set<(state: WindowState) => void>()
  const logListeners = new Set<(entry: LogEntry) => void>()
  const configListeners = new Set<(config: AppConfig) => void>()
  const progressListeners = new Set<(progress: SyncProgress) => void>()
  const logEntries: LogEntry[] = PREVIEW_LOGS.map(([level, scope, message], index) => ({
    seq: index + 1,
    at: Date.now() - (PREVIEW_LOGS.length - index) * 1200,
    level,
    scope,
    message
  }))

  let state: WindowState = { fullscreen: false }
  let config: AppConfig = PREVIEW_CONFIG
  let usage: UsageState = {
    page: 'workspace',
    sidebarCollapsed: false,
    imageDir: '',
    cardSize: 2,
    sort: 'name-asc'
  }
  let simulatedBytes = BASELINE_BYTES
  let logSeq = logEntries.length
  let logTimer: ReturnType<typeof setInterval> | null = null

  const emptyLibrary: LibraryOutcome = {
    ok: true,
    listing: { rootDir: '', path: '', folders: [], images: [] }
  }

  const apply = (next: WindowState): WindowState => {
    state = next
    listeners.forEach((listener) => listener(next))
    return next
  }

  const pushLog = (level: LogLevel, scope: string, message: string): void => {
    const entry: LogEntry = { seq: ++logSeq, at: Date.now(), level, scope, message }
    logEntries.push(entry)
    if (logEntries.length > LOG_LIMIT) logEntries.shift()
    logListeners.forEach((listener) => listener(entry))
  }

  return {
    window: {
      minimize: () => console.info('[briarwick] 预览环境：最小化'),
      close: () => console.info('[briarwick] 预览环境：关闭窗口'),
      getState: async () => state,
      toggleFullscreen: async () => apply({ fullscreen: !state.fullscreen }),
      onStateChange: (listener) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      }
    },
    system: {
      readMemory: async (): Promise<MemorySnapshot> => {
        const drift = (Math.random() - 0.45) * 6 * MEGABYTE
        simulatedBytes = Math.min(Math.max(simulatedBytes + drift, FLOOR_BYTES), CEILING_BYTES)
        return { bytes: Math.round(simulatedBytes), sampledAt: Date.now() }
      }
    },
    app: {
      getConfig: async () => config,
      updateConfig: async (patch: AppConfigPatch) => {
        config = {
          ...config,
          image: {
            rootDir: patch.imageRoot ?? config.image.rootDir,
            maxUploadBytes: patch.maxUploadBytes ?? config.image.maxUploadBytes
          },
          sync: { ...config.sync, ...patch.sync }
        }
        configListeners.forEach((listener) => listener(config))
        return config
      },
      onConfigChange: (listener) => {
        configListeners.add(listener)
        return () => {
          configListeners.delete(listener)
        }
      },
      getChangelog: async () => PREVIEW_CHANGELOG
    },
    usage: {
      read: async () => usage,
      save: (next) => {
        usage = next
      }
    },
    library: {
      // 浏览器预览没有文件系统，写操作一律回报成功即可，界面流程仍能走通
      listing: async () => emptyLibrary,
      createFolder: async () => emptyLibrary,
      renameFolder: async () => ({ ok: true }),
      deleteFolder: async () => ({ ok: true }),
      moveFolder: async () => ({ ok: true }),
      renameImage: async () => ({ ok: true }),
      deleteImage: async () => ({ ok: true }),
      copyImage: async () => ({ ok: true }),
      showInFolder: async () => undefined,
      upload: async () => emptyLibrary,
      uploadPreview: async () => ({ canceled: true }),
      paste: async () => emptyLibrary,
      pastePreview: async () => ({ ok: false, code: 'no-image' }),
      importUpload: async () => emptyLibrary,
      importPaste: async () => emptyLibrary,
      onImportProgress: () => () => undefined,
      pickFolder: async () => null
    },
    logs: {
      read: async () => logEntries.slice(),
      report: (input) => pushLog(input.level, input.scope, input.message),
      onEntry: (listener) => {
        logListeners.add(listener)

        // 有人订阅才开始造日志，最后一个订阅者离开就停，避免定时器空转
        logTimer ??= setInterval(() => {
          const [level, scope, message] = LIVE_LOGS[logSeq % LIVE_LOGS.length]
          pushLog(level, scope, message)
        }, 2600)

        return () => {
          logListeners.delete(listener)
          if (logListeners.size === 0 && logTimer) {
            clearInterval(logTimer)
            logTimer = null
          }
        }
      }
    },
    sync: {
      // 预览环境没有网络：按固定节奏推假进度，让计时计数与进度条能演示
      start: async (): Promise<SyncResult> => {
        const total = 12
        for (let done = 0; done <= total; done += 1) {
          progressListeners.forEach((listener) =>
            listener({
              phase: done === total ? 'done' : 'uploading',
              total,
              done,
              skipped: 3,
              failed: 0,
              bytesTotal: total * 1024 * 1024,
              bytesDone: done * 1024 * 1024,
              current: done === total ? '' : `sample-${done + 1}.webp`
            })
          )
          await new Promise((resolve) => setTimeout(resolve, 220))
        }

        return {
          ok: true,
          uploaded: total,
          skipped: 3,
          failed: 0,
          deleted: 0,
          bytes: total * 1024 * 1024,
          elapsedMs: total * 220
        }
      },
      cancel: () => console.info('[briarwick] 预览环境：中止同步'),
      onProgress: (listener) => {
        progressListeners.add(listener)
        return () => {
          progressListeners.delete(listener)
        }
      }
    }
  }
}
