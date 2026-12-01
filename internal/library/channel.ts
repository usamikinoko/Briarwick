import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { IPC, type ImportOptions, type ImportProgress, type LibraryActionResult, type LibraryOutcome, type PastePreview, type UploadCandidate, type UploadPreview } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { basename } from 'node:path'
import { stat } from 'node:fs/promises'
import {
  copyImage,
  createFolder,
  deleteFolder,
  deleteImage,
  importImages,
  moveFolder,
  pasteImage,
  previewPaste,
  renameFolder,
  renameImage
} from './actions'
import { IMAGE_EXTENSION_LIST, readListing } from './listing'
import { guardImagePath, guardPath, type PathGuard } from './paths'

const failure = (code: 'no-root' | 'missing-root' | 'outside-root' | 'failed'): LibraryOutcome => ({
  ok: false,
  code
})

const actionFailure = (
  code: 'no-root' | 'missing-root' | 'outside-root' | 'failed' | 'invalid-name',
  detail?: string
): LibraryActionResult => (detail ? { ok: false, code, detail } : { ok: false, code })

/** 统一入口：先把路径收敛到根目录内，再交给具体动作。 */
async function withGuard(
  path: string,
  action: (root: string, target: string) => Promise<LibraryOutcome>
): Promise<LibraryOutcome> {
  const guard: PathGuard = guardPath(path)
  if (!guard.ok) return failure(guard.code)

  try {
    return await action(guard.root, guard.target)
  } catch (error) {
    appLog.warn('library', `读取目录失败 ${guard.target}：${describeError(error)}`)
    return failure('failed')
  }
}

/**
 * 目录结构类操作的统一入口。
 *
 * 根目录本身不允许重命名、移动或删除：它是整棵树的锚点，动了它等于让
 * 设置里那条路径失效，用户下次打开只会看到「目录不存在」。
 */
async function withFolderAction(
  path: string,
  action: (root: string, target: string) => Promise<LibraryActionResult>,
  allowRoot = false
): Promise<LibraryActionResult> {
  const guard = guardPath(path)
  if (!guard.ok) return actionFailure(guard.code)
  if (!allowRoot && guard.target === guard.root) return actionFailure('invalid-name', 'root')

  try {
    return await action(guard.root, guard.target)
  } catch (error) {
    appLog.warn('library', `目录操作失败 ${guard.target}：${describeError(error)}`)
    return actionFailure('failed', describeError(error))
  }
}

/** 图像文件类操作：路径必须指向根目录内的一个真实图像文件。 */
async function withImageAction(
  path: string,
  action: (file: string) => Promise<LibraryActionResult>
): Promise<LibraryActionResult> {
  const file = guardImagePath(path)
  if (!file) return actionFailure('outside-root')

  try {
    return await action(file)
  } catch (error) {
    appLog.warn('library', `图像操作失败 ${path}：${describeError(error)}`)
    return actionFailure('failed', describeError(error))
  }
}

function parentWindow(event: IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender)
}

/** 注册图库通道：读取、建/改名/移动/删除目录、图像的改名/删除/复制、上传与粘贴。 */
export function registerLibraryChannel(): void {
  ipcMain.handle(IPC.libraryListing, (_event, path: string) =>
    withGuard(path, async (root, target) => ({ ok: true, listing: await readListing(root, target) }))
  )

  ipcMain.handle(IPC.libraryCreateFolder, (_event, path: string, name: string) =>
    withGuard(path, (root, target) => createFolder(root, target, name))
  )

  ipcMain.handle(IPC.libraryRenameFolder, (_event, path: string, name: string) =>
    withFolderAction(path, (_root, target) => renameFolder(target, name))
  )

  ipcMain.handle(IPC.libraryDeleteFolder, (_event, path: string) =>
    withFolderAction(path, (_root, target) => deleteFolder(target))
  )

  ipcMain.handle(IPC.libraryMoveFolder, (_event, path: string, targetDir: string) =>
    withFolderAction(
      path,
      async (_root, source) => {
        const destination = guardPath(targetDir)
        if (!destination.ok) return actionFailure(destination.code)
        if (destination.target.toLowerCase() === source.toLowerCase()) {
          return actionFailure('invalid-name', 'self')
        }
        return moveFolder(source, destination.target)
      }
    )
  )

  ipcMain.handle(IPC.libraryRenameImage, (_event, path: string, name: string) =>
    withImageAction(path, (file) => renameImage(file, name))
  )

  ipcMain.handle(IPC.libraryDeleteImage, (_event, path: string) =>
    withImageAction(path, (file) => deleteImage(file))
  )

  ipcMain.handle(IPC.libraryCopyImage, (_event, path: string) =>
    withImageAction(path, (file) => copyImage(file))
  )

  ipcMain.handle(IPC.libraryShowInFolder, (_event, path: string) => {
    const file = guardImagePath(path)
    if (!file) return
    shell.showItemInFolder(file)
  })

  ipcMain.handle(IPC.libraryPaste, async (event, path: string, options: ImportOptions) => {
    return withGuard(path, (root, target) =>
      pasteImage(root, target, options, (progress) =>
        event.sender.send(IPC.libraryImportProgress, progress)
      )
    )
  })

  ipcMain.handle(IPC.libraryPastePreview, async (): Promise<PastePreview> => previewPaste())

  ipcMain.handle(IPC.libraryUploadPreview, async (event, path: string): Promise<UploadPreview> => {
    const guard = guardPath(path)
    if (!guard.ok) return { canceled: true }

    const window = parentWindow(event)
    const options = {
      title: '选择要上传的图片',
      properties: ['openFile', 'multiSelections'] as const,
      filters: [{ name: '图像', extensions: IMAGE_EXTENSION_LIST }]
    }
    const selection = window
      ? await dialog.showOpenDialog(window, { ...options, properties: [...options.properties] })
      : await dialog.showOpenDialog({ ...options, properties: [...options.properties] })

    if (selection.canceled || selection.filePaths.length === 0) {
      return { canceled: true }
    }

    const files: UploadCandidate[] = []
    for (const filePath of selection.filePaths) {
      try {
        const info = await stat(filePath)
        files.push({ path: filePath, name: basename(filePath), size: info.size })
      } catch {
        // 选完就消失的文件跳过
      }
    }

    return { canceled: false, dir: guard.target, files }
  })

  ipcMain.handle(
    IPC.libraryUpload,
    async (event, path: string, files: UploadCandidate[], options: ImportOptions) => {
      const guard = guardPath(path)
      if (!guard.ok) return failure(guard.code)

      return importImages(guard.root, guard.target, files.map((file) => file.path), options, (progress: ImportProgress) =>
        event.sender.send(IPC.libraryImportProgress, progress)
      )
    }
  )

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
