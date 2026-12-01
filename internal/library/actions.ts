import { existsSync } from 'node:fs'
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, sep } from 'node:path'
import { ClipboardItem, clipboard, shell } from 'electron'
import type {
  ImportOptions,
  ImportProgress,
  LibraryActionResult,
  LibraryErrorCode,
  LibraryOutcome,
  PastePreview
} from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { loadAppConfig } from '../config/config'
import { isImageName, invalidateCountCache, readListing } from './listing'

/** 上传/粘贴的体积阈值（字节）；配置缺失时回落默认 2MB。 */
export function maxUploadBytes(): number {
  const value = loadAppConfig().image.maxUploadBytes
  return value > 0 ? value : 2 * 1024 * 1024
}

/** Windows 文件名里不允许出现的字符，另外排除首尾空白与保留名形式。 */
const ILLEGAL_NAME = /[\\/:*?"<>|]/
const NAME_LIMIT = 64

/** 名称不合规时给出对应原因，合规返回 null。 */
function nameProblem(name: string): LibraryErrorCode | null {
  if (!name || name === '.' || name === '..' || name.length > NAME_LIMIT) return 'invalid-name'
  if (ILLEGAL_NAME.test(name)) return 'invalid-name'
  return null
}

/** 目录与文件的名称都按同一套规则清洗，免得两处判定慢慢跑偏。 */
function cleanName(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : ''
}

function fail(code: LibraryErrorCode, detail?: string): LibraryActionResult {
  return detail ? { ok: false, code, detail } : { ok: false, code }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** 自动重命名的两位年份时间戳：yymmddhhmmss。 */
function shortStamp(): string {
  const now = new Date()
  return [
    String(now.getFullYear()).slice(-2),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds())
  ].join('')
}

/** 上传/粘贴进来的图像按「目录名-yymmddhhmmss」命名，重名再补序号。 */
function autoName(dir: string, extension: string): string {
  return uniqueName(dir, `${basename(dir)}-${shortStamp()}.${extension}`)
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
  const name = cleanName(rawName)
  const problem = nameProblem(name)

  if (problem) return { ok: false, code: problem }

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
 *
 * compress 为真时统一转成 PNG 并压到体积阈值附近；名字一律按
 * 「目录名-时间戳」自动生成，不再沿用源文件名。
 */
export async function importImages(
  root: string,
  dir: string,
  files: readonly string[],
  options: ImportOptions,
  onProgress?: (progress: ImportProgress) => void
): Promise<LibraryOutcome> {
  let added = 0
  const total = files.length
  const limit = maxUploadBytes()

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index] as string
    if (!isImageName(file)) continue

    onProgress?.({ done: index, total, current: basename(file) })

    try {
      if (options.compress) {
        const compressed = await compressImage(file, limit)
        await writeFile(autoName(dir, 'png'), compressed.buffer)
      } else {
        await copyFile(file, autoName(dir, extname(file).slice(1)))
      }
      added += 1
    } catch (error) {
      appLog.warn('library', `导入失败 ${file}：${describeError(error)}`)
    }
  }

  onProgress?.({ done: total, total, current: '' })

  if (added === 0) {
    return { ok: false, code: 'failed', detail: '所选文件不是支持的图像格式' }
  }

  appLog.info('library', `导入 ${added} 张到 ${dir}`)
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
/**
 * 读取剪贴板图像，只回传体积，供渲染层做体积检查后决定是否压缩。
 * 数据本身不跨进程传：落盘时主进程重新读一次剪贴板即可。
 */
export async function previewPaste(): Promise<PastePreview> {
  const image = await readClipboardImage()
  if (!image) return { ok: false, code: 'no-image' }
  return { ok: true, size: image.buffer.length }
}

/**
 * 图像压缩：统一转 PNG，并把体积压到阈值附近。
 *
 * PNG 是无损编码，压缩主要靠两步：先用最慢的压缩档（level 9）拿到
 * 无损下限；如果还超阈值，再按体积比例等比缩小分辨率，迭代逼近，
 * 直到不超阈值或缩到 64px 的兜底下限。这样既尽可能保留细节，
 * 又不至于把一张小图也强行缩小。
 */
async function compressImage(
  input: string | Buffer,
  maxBytes: number
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const sharp = await loadSharp()

  let pipeline = sharp(input)
  let meta = await pipeline.metadata()
  let width = meta.width ?? 0
  let height = meta.height ?? 0

  // 先做无损转码，能压下去就不用动分辨率
  let buffer = await sharp(input).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
  if (buffer.length <= maxBytes || width === 0 || height === 0) {
    return { buffer, width, height }
  }

  // 按体积比例估算目标分辨率：体积大致随像素数线性下降
  const ratio = Math.sqrt(maxBytes / buffer.length)
  let targetWidth = Math.max(64, Math.round(width * ratio))
  let targetHeight = Math.max(64, Math.round(height * ratio))

  for (let attempt = 0; attempt < 6; attempt += 1) {
    buffer = await sharp(input)
      .resize(targetWidth, targetHeight, { fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toBuffer()

    if (buffer.length <= maxBytes) break
    if (targetWidth <= 64 && targetHeight <= 64) break

    // 仍超就再按比例收一格，逼近阈值而不是一刀切
    const shrink = Math.sqrt(maxBytes / buffer.length)
    targetWidth = Math.max(64, Math.round(targetWidth * shrink))
    targetHeight = Math.max(64, Math.round(targetHeight * shrink))
  }

  const finalMeta = await sharp(buffer).metadata()
  return { buffer, width: finalMeta.width ?? targetWidth, height: finalMeta.height ?? targetHeight }
}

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
export async function pasteImage(
  root: string,
  dir: string,
  options: ImportOptions,
  onProgress?: (progress: ImportProgress) => void
): Promise<LibraryOutcome> {
  const image = await readClipboardImage()
  if (!image) return { ok: false, code: 'no-image' }

  onProgress?.({ done: 0, total: 1, current: '剪贴板图像' })

  try {
    if (options.compress) {
      const compressed = await compressImage(image.buffer, maxUploadBytes())
      await writeFile(autoName(dir, 'png'), compressed.buffer)
    } else {
      await writeFile(autoName(dir, image.extension), image.buffer)
    }
    onProgress?.({ done: 1, total: 1, current: '' })
    appLog.info('library', `粘贴图像到 ${dir}`)
    const outcome = await listingOf(root, dir)
    return outcome.ok ? { ...outcome, added: 1 } : outcome
  } catch (error) {
    appLog.warn('library', `粘贴图像失败：${describeError(error)}`)
    return { ok: false, code: 'failed', detail: describeError(error) }
  }
}

/** 重命名目录：只改名字，位置不动，同层重名直接拒绝。 */
export async function renameFolder(dir: string, rawName: string): Promise<LibraryActionResult> {
  const name = cleanName(rawName)
  const problem = nameProblem(name)
  if (problem) return fail(problem)

  const parent = dirname(dir)
  const target = join(parent, name)
  if (target.toLowerCase() === dir.toLowerCase()) return { ok: true }
  if (existsSync(target)) return fail('exists')

  try {
    await rename(dir, target)
    invalidateCountCache()
    appLog.info('library', `重命名目录 ${dir} -> ${target}`)
    return { ok: true }
  } catch (error) {
    appLog.warn('library', `重命名目录失败 ${dir}：${describeError(error)}`)
    return fail('failed', describeError(error))
  }
}

/**
 * 删除目录。
 *
 * 走系统回收站而不是直接抹掉：图库是用户的素材，误删一次可能就是几十分钟的
 * 重下，回收站是这类操作唯一合理的兜底。
 */
export async function deleteFolder(dir: string): Promise<LibraryActionResult> {
  try {
    await shell.trashItem(dir)
    invalidateCountCache()
    appLog.info('library', `目录已移入回收站 ${dir}`)
    return { ok: true }
  } catch (error) {
    appLog.warn('library', `删除目录失败 ${dir}：${describeError(error)}`)
    return fail('failed', describeError(error))
  }
}

/** 判断 child 是否与 parent 相同或位于其下，用于挡掉「移进自己」这类环。 */
function isInside(parent: string, child: string): boolean {
  const normalize = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()
  const normalizedParent = normalize(parent)
  const normalizedChild = normalize(child)
  return (
    normalizedChild === normalizedParent ||
    normalizedChild.startsWith(`${normalizedParent}${sep}`)
  )
}

/** 把一个目录移到另一个目录下，成为它的子目录。 */
export async function moveFolder(source: string, targetDir: string): Promise<LibraryActionResult> {
  const parent = dirname(source)
  if (parent.toLowerCase() === targetDir.toLowerCase()) return { ok: true }
  // 目标落在源内部时，搬完源就没了，直接拒绝
  if (isInside(source, targetDir)) return fail('invalid-name')

  const name = basename(source)
  const destination = join(targetDir, name)
  if (existsSync(destination)) return fail('exists')

  try {
    await rename(source, destination)
    invalidateCountCache()
    appLog.info('library', `移动目录 ${source} -> ${destination}`)
    return { ok: true }
  } catch (error) {
    appLog.warn('library', `移动目录失败 ${source}：${describeError(error)}`)
    return fail('failed', describeError(error))
  }
}

/** 重命名图像；用户没写扩展名时沿用原来的，免得文件失去关联。 */
export async function renameImage(file: string, rawName: string): Promise<LibraryActionResult> {
  const input = cleanName(rawName)
  if (!input) return fail('invalid-name')

  const original = extname(file)
  const name = extname(input) ? input : `${input}${original}`
  const problem = nameProblem(name)
  if (problem) return fail(problem)

  const target = join(dirname(file), name)
  if (target.toLowerCase() === file.toLowerCase()) return { ok: true }
  if (existsSync(target)) return fail('exists')

  try {
    await rename(file, target)
    invalidateCountCache()
    appLog.info('library', `重命名图像 ${file} -> ${target}`)
    return { ok: true }
  } catch (error) {
    appLog.warn('library', `重命名图像失败 ${file}：${describeError(error)}`)
    return fail('failed', describeError(error))
  }
}

/** 删除图像，同样进回收站。 */
export async function deleteImage(file: string): Promise<LibraryActionResult> {
  try {
    await shell.trashItem(file)
    invalidateCountCache()
    appLog.info('library', `图像已移入回收站 ${file}`)
    return { ok: true }
  } catch (error) {
    appLog.warn('library', `删除图像失败 ${file}：${describeError(error)}`)
    return fail('failed', describeError(error))
  }
}

/** 扩展名到剪贴板 MIME 的映射，写进去的是原始字节，不重新编码。 */
const IMAGE_MIMES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif'
}

/** 已经是 PNG 的走原样，其余格式先转码：Windows 剪贴板对 webp / avif 支持并不普遍。 */
const NATIVE_MIME = 'image/png'

type Sharp = typeof import('sharp')['default']

let sharpModule: Promise<Sharp> | null = null

function loadSharp(): Promise<Sharp> {
  sharpModule ??= import('sharp').then((module) => {
    const sharp = module.default
    // 与缩略图一致：关掉 libvips 自己的缓存与多线程，避免常驻内存抬起来
    sharp.cache(false)
    sharp.concurrency(1)
    return sharp
  })
  return sharpModule
}

/** 剪贴板里当前那张 PNG 的尺寸，用来确认本次写入真的生效。 */
async function clipboardPngSize(sharp: Sharp): Promise<{ width: number; height: number } | null> {
  try {
    const [item] = await clipboard.read()
    if (!item) return null
    const type = item.types.find((candidate) => candidate === NATIVE_MIME)
    if (!type) return null
    const blob = await item.getType(type)
    if (blob.size === 0) return null
    const buffer = Buffer.from(await blob.arrayBuffer())
    const meta = await sharp(buffer).metadata()
    return meta.width && meta.height ? { width: meta.width, height: meta.height } : null
  } catch {
    return null
  }
}

/**
 * 把图像放进剪贴板。
 *
 * 三条经验落在实现里：
 *   一是统一以 image/png 提交，webp / avif 这类格式不少接收方读不出来，
 *   写进去看起来成功了，粘贴过去却是空的；
 *   二是写完回读核对尺寸——系统剪贴板被别的程序占着时，`write()` 会静默
 *   返回而不报错，不回读就只能一直报「已复制」，而实际什么都没换；
 *   三是回读不能比字节数，Chromium 落盘到系统剪贴板时会重新编码 PNG，
 *   同样的图长度会变，只有解码出来的宽高才稳定。
 */
export async function copyImage(file: string): Promise<LibraryActionResult> {
  const extension = extname(file).toLowerCase()
  if (!IMAGE_MIMES[extension]) return fail('failed', 'unsupported')

  try {
    const sharp = await loadSharp()
    const started = Date.now()
    const meta = await sharp(file).metadata()
    const width = meta.width ?? 0
    const height = meta.height ?? 0

    // 转码只为兼容：webp / avif 直接写进去，不少程序读不出来，还容易被压成缩略图
    const payload =
      extension === '.png'
        ? await readFile(file)
        : await sharp(file).png({ compressionLevel: 3, adaptiveFiltering: false }).toBuffer()

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await clipboard.write([
        new ClipboardItem({ [NATIVE_MIME]: new Blob([payload], { type: NATIVE_MIME }) })
      ])

      const actual = await clipboardPngSize(sharp)
      if (actual && actual.width === width && actual.height === height) {
        appLog.info(
          'library',
          `已复制图像到剪贴板 ${file}（${width}×${height}，${Date.now() - started}ms）`
        )
        return { ok: true }
      }

      appLog.warn(
        'library',
        `剪贴板回读不一致 ${file}：期望 ${width}×${height}，读到 ${actual ? `${actual.width}×${actual.height}` : '空'}（第 ${attempt} 次）`
      )
      if (attempt === 1) {
        // 上一轮的残留会挡住这次写入，先清空再试一遍
        clipboard.clear()
        await new Promise((resolve) => setTimeout(resolve, 60))
      }
    }

    return fail('failed', 'clipboard')
  } catch (error) {
    appLog.warn('library', `复制图像失败 ${file}：${describeError(error)}`)
    return fail('failed', describeError(error))
  }
}
