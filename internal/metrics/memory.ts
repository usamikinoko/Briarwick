import { app, ipcMain } from 'electron'
import { IPC, type MemorySnapshot } from '@ipc/contract'

const BYTES_PER_KILOBYTE = 1024

/**
 * 汇总主进程、渲染进程、GPU 与工具进程的工作集，
 * 得到整个应用此刻真实占用的物理内存。
 */
export function readMemorySnapshot(): MemorySnapshot {
  const kilobyteSum = app
    .getAppMetrics()
    .reduce((total, metric) => total + (metric.memory?.workingSetSize ?? 0), 0)

  return { bytes: kilobyteSum * BYTES_PER_KILOBYTE, sampledAt: Date.now() }
}

/** 注册内存采样通道，由渲染层按需轮询。 */
export function registerMemoryChannel(): void {
  ipcMain.handle(IPC.systemMemory, () => readMemorySnapshot())
}
