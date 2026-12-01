/**
 * 主进程与渲染进程之间的共享契约。
 *
 * 这里是唯一的真实来源：通道名、数据结构与桥接口都在此声明，
 * 主进程的通道注册、预加载的桥实现、渲染层的类型引用都从它派生。
 */

/** IPC 通道名，统一前缀避免与其他模块的通道冲突。 */
export const IPC = {
  windowMinimize: 'briarwick:window:minimize',
  windowClose: 'briarwick:window:close',
  windowGetState: 'briarwick:window:get-state',
  windowToggleFullscreen: 'briarwick:window:toggle-fullscreen',
  windowStateChanged: 'briarwick:window:state-changed',
  systemMemory: 'briarwick:system:memory',
  appConfig: 'briarwick:app:config',
  appConfigUpdate: 'briarwick:app:config-update',
  appConfigChanged: 'briarwick:app:config-changed',
  appChangelog: 'briarwick:app:changelog',
  usageRead: 'briarwick:usage:read',
  usageSave: 'briarwick:usage:save',
  libraryListing: 'briarwick:library:listing',
  libraryCreateFolder: 'briarwick:library:create-folder',
  libraryRenameFolder: 'briarwick:library:rename-folder',
  libraryDeleteFolder: 'briarwick:library:delete-folder',
  libraryMoveFolder: 'briarwick:library:move-folder',
  libraryRenameImage: 'briarwick:library:rename-image',
  libraryDeleteImage: 'briarwick:library:delete-image',
  libraryCopyImage: 'briarwick:library:copy-image',
  libraryShowInFolder: 'briarwick:library:show-in-folder',
  libraryUpload: 'briarwick:library:upload',
  libraryUploadPreview: 'briarwick:library:upload-preview',
  libraryPaste: 'briarwick:library:paste',
  libraryPastePreview: 'briarwick:library:paste-preview',
  libraryImportProgress: 'briarwick:library:import-progress',
  libraryPickFolder: 'briarwick:library:pick-folder',
  syncStart: 'briarwick:sync:start',
  syncCancel: 'briarwick:sync:cancel',
  syncProgress: 'briarwick:sync:progress',
  logSnapshot: 'briarwick:log:snapshot',
  logAppend: 'briarwick:log:append',
  logStream: 'briarwick:log:stream'
} as const

/** 窗口的可观测状态，也是渲染层需要回显的内容。 */
export interface WindowState {
  readonly fullscreen: boolean
}

/** 一次内存采样。bytes 为整个应用所有进程的工作集之和。 */
export interface MemorySnapshot {
  readonly bytes: number
  readonly sampledAt: number
}

/** 图像管理相关设置。 */
export interface ImageConfig {
  /** 图像资源根目录；为空表示尚未配置，此时图库不做任何扫描。 */
  readonly rootDir: string
  /** 上传/粘贴图像的体积上限（字节）；超过时提示压缩，默认 2MB。 */
  readonly maxUploadBytes: number
}

/**
 * COS 云同步设置。
 *
 * 参数取自 Remotely Save 的 S3 配置：腾讯云 COS 走 S3 兼容接口，
 * 同一套签名与列举语义可以原样搬过来。只保留单向上传真正用得上的项，
 * 加密、CORS 代理、分片并发这些在桌面端要么不适用、要么用不到。
 */
export interface CosSyncConfig {
  /** 服务地址，如 cos.ap-shanghai.myqcloud.com；不带协议与桶名。 */
  readonly endpoint: string
  /** 地域，参与签名，必须与地址一致。 */
  readonly region: string
  /** 存储桶名，含 APPID 后缀。 */
  readonly bucket: string
  /** SecretId。 */
  readonly accessKeyId: string
  /** SecretKey。 */
  readonly secretAccessKey: string
  /** 远端路径前缀；为空表示直接放在桶根目录。 */
  readonly remotePrefix: string
  /** 用 path-style 寻址（地址/桶名/对象）而不是桶名.地址。 */
  readonly forcePathStyle: boolean
  /** 为每层目录写一个零字节占位对象，方便在控制台里看到层级。 */
  readonly generateFolderObject: boolean
  /** 并发上传数。 */
  readonly concurrency: number
  /** 超过此字节数的文件直接跳过；小于等于 0 表示不限。 */
  readonly skipSizeLargerThan: number
  /** 删除远端存在、本地已不存在的对象，让桶成为图库的镜像。 */
  readonly deleteRemote: boolean
  /** 删除保护阈值：拟删除对象占比超过该百分比时中止整次同步。 */
  readonly protectModifyPercentage: number
}

/** 启动配置，对应根目录 config.yaml；字段缺失时由主进程补默认值。 */
export interface AppConfig {
  /** 项目名称，显示在标题栏、侧边栏与「关于」菜单。 */
  readonly name: string
  /** 版本号，与 package.json 解耦，便于在配置文件里单独调整。 */
  readonly version: string
  readonly window: {
    /** 启动时是否最大化（最大化保留系统任务栏，区别于全屏）。 */
    readonly maximize: boolean
  }
  readonly image: ImageConfig
  readonly sync: CosSyncConfig
}

/** 可写回配置文件的部分：只开放设置页能改的字段。 */
export interface AppConfigPatch {
  readonly imageRoot?: string
  /** 上传/粘贴图像体积上限（字节）。 */
  readonly maxUploadBytes?: number
  /** 只带改动过的键，未出现的键保持配置里的原值。 */
  readonly sync?: Partial<CosSyncConfig>
}

/**
 * 用户使用状态：关掉再打开要回到原样。
 *
 * 与 config.yaml 分开存：前者是用户偏好与功能依赖，后者是界面现场，
 * 混在一起会让配置文件在每次切页时都被重写。
 */
export interface UsageState {
  /** 当前页面标识，与渲染层的路由表同名字符串。 */
  readonly page: string
  readonly sidebarCollapsed: boolean
  /** 图像管理里最后停留的目录；为空表示回到根目录。 */
  readonly imageDir: string
  /** 图库卡片的尺寸档位，0 最小、4 最大。 */
  readonly cardSize: number
  /** 图库的排列方式，下次进来沿用。 */
  readonly sort: LibrarySort
}

/** 图库排列方式：按名称或按目录内图像总数，各分正逆两向。 */
export type LibrarySort = 'name-asc' | 'name-desc' | 'count-asc' | 'count-desc'

/** 文件树里的一个目录节点。imageCount 为含子目录在内的图像总数。 */
export interface LibraryFolder {
  readonly name: string
  readonly path: string
  readonly imageCount: number
  /** 直属子目录数量，用来判断这一层还要不要展开箭头。 */
  readonly folderCount: number
}

/** 图库里的一张图，只带列表需要的元信息，图像本体走缩略图协议。 */
export interface LibraryImage {
  readonly name: string
  readonly path: string
  readonly size: number
  readonly modifiedAt: number
}

/** 一次目录读取的结果：子目录 + 直属图像。 */
export interface LibraryListing {
  readonly rootDir: string
  readonly path: string
  readonly folders: readonly LibraryFolder[]
  readonly images: readonly LibraryImage[]
}

/** 图库操作失败的原因，渲染层据此给出对应文案而不必解析错误串。 */
export type LibraryErrorCode =
  | 'no-root'
  | 'missing-root'
  | 'outside-root'
  | 'invalid-name'
  | 'exists'
  | 'no-image'
  | 'failed'

export type LibraryOutcome =
  | {
      readonly ok: true
      readonly listing: LibraryListing
      /** 本次写入的图像数量，上传与粘贴用来提示结果。 */
      readonly added?: number
    }
  | { readonly ok: false; readonly code: LibraryErrorCode; readonly detail?: string }

/** 上传预览：弹出文件选择框后回传候选文件，体积检查由渲染层决定后再导入。 */
export type UploadPreview =
  | { readonly canceled: true }
  | { readonly canceled: false; readonly dir: string; readonly files: readonly UploadCandidate[] }

export interface UploadCandidate {
  readonly path: string
  readonly name: string
  readonly size: number
}

/** 粘贴预览：读取剪贴板图像，只回传体积，落盘等渲染层定夺。 */
export type PastePreview =
  | { readonly ok: false; readonly code: LibraryErrorCode }
  | { readonly ok: true; readonly size: number }

/** 导入进度：压缩与写入过程中逐张回传。 */
export interface ImportProgress {
  readonly done: number
  readonly total: number
  readonly current: string
}

/** 导入选项：压缩时统一转 PNG 并尽量贴近体积阈值。 */
export interface ImportOptions {
  readonly compress: boolean
}

/**
 * 只回报成败的操作结果。
 *
 * 重命名、删除、移动这类动作改动的是目录结构本身，渲染层拿旧路径也拼不出
 * 新的视图，与其回一份可能已经过期的列表，不如让它统一重读一次。
 */
export type LibraryActionResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: LibraryErrorCode; readonly detail?: string }

/** 同步所处的阶段，渲染层据此换提示文案。 */
export type SyncPhase =
  | 'scanning'
  | 'listing'
  | 'uploading'
  | 'deleting'
  | 'done'
  | 'failed'
  | 'canceled'

/** 同步进度，每完成一项就回传一次；计数全是累计值而不是增量。 */
export interface SyncProgress {
  readonly phase: SyncPhase
  /** 需要传输的对象总数；扫完本地与远端之后才确定。 */
  readonly total: number
  readonly done: number
  readonly skipped: number
  readonly failed: number
  readonly bytesTotal: number
  readonly bytesDone: number
  /** 正在处理的对象名（不含前缀），用来给出「正在做什么」的实感。 */
  readonly current: string
}

/** 同步失败的原因分类。 */
export type SyncErrorCode =
  | 'no-root'
  | 'missing-root'
  | 'not-configured'
  | 'auth'
  | 'network'
  | 'guard'
  | 'canceled'
  | 'failed'

/** 一次同步的最终结果，计数与进度同口径。 */
export interface SyncResult {
  readonly ok: boolean
  readonly code?: SyncErrorCode
  readonly detail?: string
  readonly uploaded: number
  readonly skipped: number
  readonly failed: number
  readonly deleted: number
  readonly bytes: number
  readonly elapsedMs: number
}

/** 开发日志中的一条记录。 */
export interface ChangelogItem {  readonly time: string
  readonly tag: string
  readonly text: string
}

/** 开发日志按天分组，一个日期对应一组条目。 */
export interface ChangelogDay {
  readonly date: string
  readonly items: readonly ChangelogItem[]
}

/** 日志等级，沿用传统四级，由低到高。 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

/** 一条运行日志。seq 自进程启动起单调递增，可直接当行号用。 */
export interface LogEntry {
  readonly seq: number
  /** 毫秒时间戳，格式化交给展示层，传输层只保留原始值。 */
  readonly at: number
  readonly level: LogLevel
  /** 产生日志的模块，如 window / config / renderer。 */
  readonly scope: string
  readonly message: string
}

/** 渲染层上报日志时的入参，序号与时间由主进程补齐。 */
export interface LogReport {
  readonly level: LogLevel
  readonly scope: string
  readonly message: string
}

/** 预加载脚本注入到 window.briarwick 的能力集合。 */
export interface BriarwickBridge {
  readonly window: {
    /** 隐藏窗口（最小化到任务栏）。 */
    minimize(): void
    /** 关闭窗口。 */
    close(): void
    /** 主动查询一次窗口状态。 */
    getState(): Promise<WindowState>
    /** 在全屏与窗口化之间切换，并返回切换后的状态。 */
    toggleFullscreen(): Promise<WindowState>
    /** 订阅窗口状态变化，返回取消订阅函数。 */
    onStateChange(listener: (state: WindowState) => void): () => void
  }
  readonly system: {
    /** 读取一次应用内存占用。 */
    readMemory(): Promise<MemorySnapshot>
  }
  readonly app: {
    /** 读取启动配置。 */
    getConfig(): Promise<AppConfig>
    /** 写回设置页的改动，返回落盘后的完整配置。 */
    updateConfig(patch: AppConfigPatch): Promise<AppConfig>
    /** 订阅配置变化，返回取消订阅函数。 */
    onConfigChange(listener: (config: AppConfig) => void): () => void
    /** 读取 update.yaml 解析后的开发日志。 */
    getChangelog(): Promise<readonly ChangelogDay[]>
  }
  readonly usage: {
    /** 读取上一次退出时的界面状态。 */
    read(): Promise<UsageState>
    /** 保存界面状态，由主进程合并写盘。 */
    save(state: UsageState): void
  }
  readonly library: {
    /** 读取指定目录（须位于图像资源根目录内）的直属内容。 */
    listing(path: string): Promise<LibraryOutcome>
    /** 在指定目录下新建子目录。 */
    createFolder(path: string, name: string): Promise<LibraryOutcome>
    /** 重命名目录，新名字不能与同级重名。 */
    renameFolder(path: string, name: string): Promise<LibraryActionResult>
    /** 把目录连同内容移入系统回收站。 */
    deleteFolder(path: string): Promise<LibraryActionResult>
    /** 把目录移动到另一个目录下，成为它的子目录。 */
    moveFolder(path: string, targetDir: string): Promise<LibraryActionResult>
    /** 重命名图像文件，省略扩展名时保留原扩展名。 */
    renameImage(path: string, name: string): Promise<LibraryActionResult>
    /** 把图像文件移入系统回收站。 */
    deleteImage(path: string): Promise<LibraryActionResult>
    /** 把图像写入剪贴板，可直接粘贴到其他应用。 */
    copyImage(path: string): Promise<LibraryActionResult>
    /** 在系统文件管理器中定位到该图像（选中而非打开）。 */
    showInFolder(path: string): Promise<void>
    /** 选择本地图片并复制到指定目录。 */
    upload(path: string): Promise<LibraryOutcome>
    /** 弹出文件选择框，回传候选文件供体积检查，不落地。 */
    uploadPreview(path: string): Promise<UploadPreview>
    /** 读取剪贴板图像并写入指定目录。 */
    paste(path: string): Promise<LibraryOutcome>
    /** 读取剪贴板图像体积，供体积检查，不落地。 */
    pastePreview(): Promise<PastePreview>
    /** 按选项导入上传候选（compress 时压缩转 PNG）。 */
    importUpload(dir: string, files: readonly UploadCandidate[], options: ImportOptions): Promise<LibraryOutcome>
    /** 按选项导入剪贴板图像。 */
    importPaste(dir: string, options: ImportOptions): Promise<LibraryOutcome>
    /** 订阅导入进度，返回取消订阅函数。 */
    onImportProgress(listener: (progress: ImportProgress) => void): () => void
    /** 弹出目录选择框，返回选中的绝对路径，取消则返回 null。 */
    pickFolder(): Promise<string | null>
  }
  readonly logs: {
    /** 取一次内存中的历史日志，进入页面时先铺满再增量。 */
    read(): Promise<readonly LogEntry[]>
    /** 从渲染层补一条日志，前端异常因此也能进同一份文件。 */
    report(input: LogReport): void
    /** 订阅后续日志，返回取消订阅函数。 */
    onEntry(listener: (entry: LogEntry) => void): () => void
  }
  readonly sync: {
    /** 开始一次本地图库到 COS 的同步；进行中再调只会拿到上一次的结果。 */
    start(): Promise<SyncResult>
    /** 请求中止，实际在下一次轮询时生效。 */
    cancel(): void
    /** 订阅同步进度，返回取消订阅函数。 */
    onProgress(listener: (progress: SyncProgress) => void): () => void
  }
}
