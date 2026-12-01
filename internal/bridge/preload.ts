import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IPC,
  type AppConfig,
  type BriarwickBridge,
  type ChangelogDay,
  type MemorySnapshot,
  type WindowState
} from '@ipc/contract'

/**
 * 预加载脚本只做一件事：把白名单能力映射到 window.briarwick。
 * 渲染层拿不到 ipcRenderer 本身，通道名也不会外泄成任意调用。
 */
const bridge: BriarwickBridge = {
  window: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    close: () => ipcRenderer.send(IPC.windowClose),
    getState: () => ipcRenderer.invoke(IPC.windowGetState) as Promise<WindowState>,
    toggleFullscreen: () =>
      ipcRenderer.invoke(IPC.windowToggleFullscreen) as Promise<WindowState>,
    onStateChange: (listener) => {
      const handler = (_event: IpcRendererEvent, state: WindowState): void => listener(state)
      ipcRenderer.on(IPC.windowStateChanged, handler)
      return () => {
        ipcRenderer.off(IPC.windowStateChanged, handler)
      }
    }
  },
  system: {
    readMemory: () => ipcRenderer.invoke(IPC.systemMemory) as Promise<MemorySnapshot>
  },
  app: {
    getConfig: () => ipcRenderer.invoke(IPC.appConfig) as Promise<AppConfig>,
    getChangelog: () => ipcRenderer.invoke(IPC.appChangelog) as Promise<readonly ChangelogDay[]>
  }
}

contextBridge.exposeInMainWorld('briarwick', bridge)
