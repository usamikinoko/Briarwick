import { existsSync } from 'node:fs'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { clipboard } from 'electron'
import type { LibraryOutcome } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { isImageName, invalidateCountCache, readListing } from './listing'

/** Windows 文件名里不允许出现的字符，另外排除首尾空白与保留名形式。 */
const ILLEGAL_NAME = /[\\/:*?"<>|]/
const NAME_LIMIT = 64

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function stamp(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds())
  ].join('')
}

/** 重名时追加序号，不覆盖用户已有的文件。 */
function uniqueName(dir: string, name: string): string {
  if (!existsSync(join(dir, name))) return name

  const extension = extname(name)
  const base = name.slice(0, name.length - extension.length)

  for (let index = 1; index < 1000; index += 1) {
    const candidate = `${base} (${index})${extension}`
    if (!existsSync(join(dir, candidate))) return candidate
  }

  return `${base}-${Date.now()}${extension}`
}

async function listingOf(root: string, dir: string): Promise<LibraryOutcome> {
  // 目录内容变了，缓存的图像计数必须作废，否则 badge 要等几秒才更新
  invalidateCountCache()
  return { ok: true, listing: await readListing(root, dir) }
}

/** 新建子目录；名称先过一遍校验，避免在磁盘上造出打不开的路径。 */
export async function createFolder(root: string, dir: string, rawName: string): Promise<LibraryOutcome> {
  const name = typeof rawName === 'string' ? rawName.trim() : ''

  if (!name || name === '.' || name === '..' || name.length > NAME_LIMIT || ILLEGAL_NAME.test(name)) {
    return { ok: false, code: 'invalid-name' }
  }

  const target = join(dir, name)
  if (existsSync(target)) return { ok: false, code: 'exists' }

  try {
    await mkdir(target)
    appLog.info('library', `新建目录 ${target}`)
    return listingOf(root, dir)
  } catch (error) {
    appLog.warn('library', `新建目录失败：${describeError(error)}`)
    return { ok: false, code: 'failed', detail: describeError(error) }
  }
}

/**
 * 把外部文件复制进当前目录。
 *
 * 用复制而不是移动：用户选的可能是别的项目正在引用的图，
 * 上传的语义是「纳入图库」，不是「搬走原件」。
 */
export async function importImages(
  root: string,
  dir: string,
  files: readonly string[]
): Promise<LibraryOutcome> {
  let added = 0

  for (const file of files) {
    if (!isImageName(file)) continue

    try {
      await copyFile(file, join(dir, uniqueName(dir, basename(file))))
      added += 1
    } catch (error) {
      appLog.warn('library', `复制失败 ${file}：${describeError(error)}`)
    }
  }

  if (added === 0) {
    return { ok: false, code: 'failed', detail: '所选文件不是支持的图像格式' }
  }

  appLog.info('library', `上传 ${added} 张到 ${dir}`)
  const outcome = await listingOf(root, dir)
  return outcome.ok ? { ...outcome, added } : outcome
}

/** 剪贴板里常见的图像 MIME 与其落盘扩展名。 */
const IMAGE_MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/avif': 'avif'
}

/**
 * 读取剪贴板里的图像。
 *
 * Electron 45 起剪贴板改成了异步的类 W3C 接口：read() 拿到的是若干
 * ClipboardItem，再按 MIME 取 Blob。这里直接拿原始字节落盘，不重新编码，
 * 截图粘贴进来时不会因为转码掉画质。
 */
async function readClipboardImage(): Promise<{ buffer: Buffer; extension: string } | null> {
  let items
  try {
    items = await clipboard.read()
  } catch (error) {
    appLog.warn('library', `读取剪贴板失败：${describeError(error)}`)
    return null
  }

  for (const item of items) {
    const mime = item.types.find((type) => type.startsWith('image/'))
    if (!mime) continue

    try {
      const payload = (await item.getType(mime)) as unknown
      if (!(payload instanceof Blob)) continue

      const buffer = Buffer.from(await payload.arrayBuffer())
      if (buffer.length === 0) continue

      return { buffer, extension: IMAGE_MIME_EXTENSIONS[mime] ?? 'png' }
    } catch (error) {
      appLog.warn('library', `解析剪贴板图像失败：${describeError(error)}`)
    }
  }

  return null
}

/** 读取剪贴板图像并落盘；剪贴板里没有图像时明确回报，而不是写空文件。 */
export async function pasteImage(root: string, dir: string): Promise<LibraryOutcome> {
  const image = await readClipboardImage()
  if (!image) return { ok: false, code: 'no-image' }

  const target = join(dir, uniqueName(dir, `paste-${stamp()}.${image.extension}`))

  try {
    await writeFile(target, image.buffer)
    appLog.info('library', `粘贴图像 ${target}`)
    const outcome = await listingOf(root, dir)
    return outcome.ok ? { ...outcome, added: 1 } : outcome
  } catch (error) {
    appLog.warn('library', `粘贴图像失败：${describeError(error)}`)
    return { ok: false, code: 'failed', detail: describeError(error) }
  }
}
