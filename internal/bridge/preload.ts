import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IPC,
  type AppConfig,
  type AppConfigPatch,
  type BriarwickBridge,
  type ChangelogDay,
  type ImportProgress,
  type LibraryActionResult,
  type LibraryOutcome,
  type LogEntry,
  type MemorySnapshot,
  type PastePreview,
  type SyncProgress,
  type SyncResult,
  type UploadPreview,
  type UsageState,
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
    updateConfig: (patch: AppConfigPatch) =>
      ipcRenderer.invoke(IPC.appConfigUpdate, patch) as Promise<AppConfig>,
    onConfigChange: (listener) => {
      const handler = (_event: IpcRendererEvent, config: AppConfig): void => listener(config)
      ipcRenderer.on(IPC.appConfigChanged, handler)
      return () => {
        ipcRenderer.off(IPC.appConfigChanged, handler)
      }
    },
    getChangelog: () => ipcRenderer.invoke(IPC.appChangelog) as Promise<readonly ChangelogDay[]>
  },
  usage: {
    read: () => ipcRenderer.invoke(IPC.usageRead) as Promise<UsageState>,
    save: (state) => ipcRenderer.send(IPC.usageSave, state)
  },
  library: {
    listing: (path) => ipcRenderer.invoke(IPC.libraryListing, path) as Promise<LibraryOutcome>,
    createFolder: (path, name) =>
      ipcRenderer.invoke(IPC.libraryCreateFolder, path, name) as Promise<LibraryOutcome>,
    renameFolder: (path, name) =>
      ipcRenderer.invoke(IPC.libraryRenameFolder, path, name) as Promise<LibraryActionResult>,
    deleteFolder: (path) =>
      ipcRenderer.invoke(IPC.libraryDeleteFolder, path) as Promise<LibraryActionResult>,
    moveFolder: (path, targetDir) =>
      ipcRenderer.invoke(IPC.libraryMoveFolder, path, targetDir) as Promise<LibraryActionResult>,
    renameImage: (path, name) =>
      ipcRenderer.invoke(IPC.libraryRenameImage, path, name) as Promise<LibraryActionResult>,
    deleteImage: (path) =>
      ipcRenderer.invoke(IPC.libraryDeleteImage, path) as Promise<LibraryActionResult>,
    copyImage: (path) =>
      ipcRenderer.invoke(IPC.libraryCopyImage, path) as Promise<LibraryActionResult>,
    showInFolder: (path) => ipcRenderer.invoke(IPC.libraryShowInFolder, path) as Promise<void>,
    upload: (path) => ipcRenderer.invoke(IPC.libraryUpload, path) as Promise<LibraryOutcome>,
    uploadPreview: (path) => ipcRenderer.invoke(IPC.libraryUploadPreview, path) as Promise<UploadPreview>,
    paste: (path) => ipcRenderer.invoke(IPC.libraryPaste, path) as Promise<LibraryOutcome>,
    pastePreview: () => ipcRenderer.invoke(IPC.libraryPastePreview) as Promise<PastePreview>,
    importUpload: (dir, files, options) =>
      ipcRenderer.invoke(IPC.libraryUpload, dir, files, options) as Promise<LibraryOutcome>,
    importPaste: (dir, options) =>
      ipcRenderer.invoke(IPC.libraryPaste, dir, options) as Promise<LibraryOutcome>,
    onImportProgress: (listener) => {
      const handler = (_event: IpcRendererEvent, progress: ImportProgress): void => listener(progress)
      ipcRenderer.on(IPC.libraryImportProgress, handler)
      return () => {
        ipcRenderer.off(IPC.libraryImportProgress, handler)
      }
    },
    pickFolder: () => ipcRenderer.invoke(IPC.libraryPickFolder) as Promise<string | null>
  },
  logs: {
    read: () => ipcRenderer.invoke(IPC.logSnapshot) as Promise<readonly LogEntry[]>,
    report: (input) => ipcRenderer.send(IPC.logAppend, input),
    onEntry: (listener) => {
      const handler = (_event: IpcRendererEvent, entry: LogEntry): void => listener(entry)
      ipcRenderer.on(IPC.logStream, handler)
      return () => {
        ipcRenderer.off(IPC.logStream, handler)
      }
    }
  },
  sync: {
    start: () => ipcRenderer.invoke(IPC.syncStart) as Promise<SyncResult>,
    cancel: () => ipcRenderer.send(IPC.syncCancel),
    onProgress: (listener) => {
      const handler = (_event: IpcRendererEvent, progress: SyncProgress): void => listener(progress)
      ipcRenderer.on(IPC.syncProgress, handler)
      return () => {
        ipcRenderer.off(IPC.syncProgress, handler)
      }
    }
  }
}

contextBridge.exposeInMainWorld('briarwick', bridge)
