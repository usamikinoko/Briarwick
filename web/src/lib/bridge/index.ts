import type { BriarwickBridge } from '@ipc/contract'
import { createMockBridge } from './mock'

/**
 * 渲染层访问桌面能力的唯一入口。
 *
 * Electron 内用预加载注入的真实桥；在浏览器里预览界面时退回模拟实现，
 * 组件因此不必关心自己跑在哪一层。
 */
export const bridge: BriarwickBridge = window.briarwick ?? createMockBridge()
