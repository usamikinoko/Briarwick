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
  libraryUpload: 'briarwick:library:upload',
  libraryPaste: 'briarwick:library:paste',
  libraryPickFolder: 'briarwick:library:pick-folder',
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
}

/** 可写回配置文件的部分：只开放设置页能改的字段。 */
export interface AppConfigPatch {
  readonly imageRoot?: string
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

/**
 * 只回报成败的操作结果。
 *
 * 重命名、删除、移动这类动作改动的是目录结构本身，渲染层拿旧路径也拼不出
 * 新的视图，与其回一份可能已经过期的列表，不如让它统一重读一次。
 */
export type LibraryActionResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly code: LibraryErrorCode; readonly detail?: string }

/** 开发日志中的一条记录。 */
export interface ChangelogItem {
  readonly time: string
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
    /** 选择本地图片并复制到指定目录。 */
    upload(path: string): Promise<LibraryOutcome>
    /** 读取剪贴板图像并写入指定目录。 */
    paste(path: string): Promise<LibraryOutcome>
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
}
