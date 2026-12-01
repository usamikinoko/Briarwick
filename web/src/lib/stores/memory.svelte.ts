import { bridge } from '$lib/bridge'

const SAMPLE_INTERVAL_MS = 1000

let bytes = $state(0)

/** 应用整体内存占用，单位字节，只读；展示时再折算成人类可读单位。 */
export const memoryMeter = {
  get bytes(): number {
    return bytes
  }
}

/**
 * 按固定间隔向主进程采样内存，返回停止采样的函数。
 *
 * 采样失败（窗口正在关闭、通道已断开）时保留上一次读数，
 * 不让状态栏的数字跳回 0。
 */
export function bindMemoryMeter(intervalMs: number = SAMPLE_INTERVAL_MS): () => void {
  const sample = async (): Promise<void> => {
    try {
      const snapshot = await bridge.system.readMemory()
      bytes = snapshot.bytes
    } catch {
      return
    }
  }

  void sample()
  const timer = setInterval(() => void sample(), intervalMs)

  return () => clearInterval(timer)
}
