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
  appChangelog: 'briarwick:app:changelog',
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
}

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
    /** 读取 update.yaml 解析后的开发日志。 */
    getChangelog(): Promise<readonly ChangelogDay[]>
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
