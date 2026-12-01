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
  systemMemory: 'briarwick:system:memory'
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
}
