import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { IPC, type LibraryOutcome } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { createFolder, importImages, pasteImage } from './actions'
import { IMAGE_EXTENSION_LIST, readListing } from './listing'
import { guardPath } from './paths'

type Guarded =
  | { readonly ok: true; readonly root: string; readonly target: string }
  | { readonly ok: false; readonly code: 'no-root' | 'missing-root' | 'outside-root' }

const failure = (code: 'no-root' | 'missing-root' | 'outside-root' | 'failed'): LibraryOutcome => ({
  ok: false,
  code
})

/** 统一入口：先把路径收敛到根目录内，再交给具体动作。 */
async function withGuard(
  path: string,
  action: (root: string, target: string) => Promise<LibraryOutcome>
): Promise<LibraryOutcome> {
  const guard: Guarded = guardPath(path)
  if (!guard.ok) return failure(guard.code)

  try {
    return await action(guard.root, guard.target)
  } catch (error) {
    appLog.warn('library', `读取目录失败 ${guard.target}：${describeError(error)}`)
    return failure('failed')
  }
}

function parentWindow(event: IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender)
}

/** 注册图库通道：读取、建目录、上传、粘贴，以及设置页的目录选择。 */
export function registerLibraryChannel(): void {
  ipcMain.handle(IPC.libraryListing, (_event, path: string) =>
    withGuard(path, async (root, target) => ({ ok: true, listing: await readListing(root, target) }))
  )

  ipcMain.handle(IPC.libraryCreateFolder, (_event, path: string, name: string) =>
    withGuard(path, (root, target) => createFolder(root, target, name))
  )

  ipcMain.handle(IPC.libraryPaste, (_event, path: string) =>
    withGuard(path, (root, target) => pasteImage(root, target))
  )

  ipcMain.handle(IPC.libraryUpload, async (event, path: string) => {
    const guard = guardPath(path)
    if (!guard.ok) return failure(guard.code)

    const window = parentWindow(event)
    const selection = window
      ? await dialog.showOpenDialog(window, {
          title: '选择要上传的图片',
          properties: ['openFile', 'multiSelections'],
          filters: [{ name: '图像', extensions: IMAGE_EXTENSION_LIST }]
        })
      : await dialog.showOpenDialog({
          title: '选择要上传的图片',
          properties: ['openFile', 'multiSelections'],
          filters: [{ name: '图像', extensions: IMAGE_EXTENSION_LIST }]
        })

    if (selection.canceled || selection.filePaths.length === 0) {
      return { ok: false, code: 'failed', detail: 'canceled' } satisfies LibraryOutcome
    }

    return withGuard(path, (root, target) => importImages(root, target, selection.filePaths))
  })

  ipcMain.handle(IPC.libraryPickFolder, async (event): Promise<string | null> => {
    const window = parentWindow(event)
    const options = {
      title: '选择图像资源目录',
      properties: ['openDirectory', 'createDirectory'] as const
    }

    const selection = window
      ? await dialog.showOpenDialog(window, { ...options, properties: [...options.properties] })
      : await dialog.showOpenDialog({ ...options, properties: [...options.properties] })

    return selection.canceled ? null : (selection.filePaths[0] ?? null)
  })
}
