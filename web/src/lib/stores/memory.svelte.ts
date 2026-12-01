import { bridge } from '$lib/bridge'

/**
 * 采样间隔取 2 秒。
 *
 * 状态栏是个数字，不是仪表盘：一秒一次与两秒一次看起来没差别，
 * 但每次采样都要主进程汇总所有进程的工作集，降低频率等于白捡的省电。
 */
const SAMPLE_INTERVAL_MS = 2000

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
 * 窗口不可见时完全停表：最小化后还每秒唤醒一次渲染进程毫无意义。
 * 采样失败（窗口正在关闭、通道已断开）时保留上一次读数，不让数字跳回 0。
 */
export function bindMemoryMeter(intervalMs: number = SAMPLE_INTERVAL_MS): () => void {
  let timer: ReturnType<typeof setInterval> | null = null

  const sample = async (): Promise<void> => {
    try {
      const snapshot = await bridge.system.readMemory()
      bytes = snapshot.bytes
    } catch {
      // 保留上一次读数
    }
  }

  const start = (): void => {
    if (timer) return
    void sample()
    timer = setInterval(() => void sample(), intervalMs)
  }

  const stop = (): void => {
    if (!timer) return
    clearInterval(timer)
    timer = null
  }

  const onVisibility = (): void => {
    if (document.hidden) stop()
    else start()
  }

  start()
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    stop()
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
