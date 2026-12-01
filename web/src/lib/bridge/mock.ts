import type { BriarwickBridge, MemorySnapshot, WindowState } from '@ipc/contract'

const MEGABYTE = 1024 * 1024
const BASELINE_BYTES = 196 * MEGABYTE
const FLOOR_BYTES = 128 * MEGABYTE
const CEILING_BYTES = 420 * MEGABYTE

/**
 * 浏览器预览用的桥实现。
 *
 * 用 `pnpm dev` 打开 Vite 地址调界面时没有 Electron 运行时，
 * 这里给出可交互的等价实现，让窗口按钮与内存读数仍能演示。
 */
export function createMockBridge(): BriarwickBridge {
  const listeners = new Set<(state: WindowState) => void>()
  let state: WindowState = { fullscreen: true }
  let simulatedBytes = BASELINE_BYTES

  const apply = (next: WindowState): WindowState => {
    state = next
    listeners.forEach((listener) => listener(next))
    return next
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
    }
  }
}
