import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { LibraryFolder, LibraryImage, LibraryListing } from '@ipc/contract'

/** 支持预览的图像扩展名；不给 SVG 留位置，缩略图管线读不了它。 */
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'])

/** 系统与版本控制留下的目录，进图库只会污染树。 */
const SKIP_DIRECTORIES = new Set(['$recycle.bin', 'system volume information', 'node_modules'])

/** 递归计数的缓存寿命：目录树展开很频繁，但改动是低频的。 */
const COUNT_TTL_MS = 5000

export const IMAGE_EXTENSION_LIST = [...IMAGE_EXTENSIONS].map((extension) => extension.slice(1))

/** 一个目录的统计：图像数递归到底，子目录数只看直属一层。 */
interface DirectoryStats {
  readonly images: number
  readonly folders: number
}

const countCache = new Map<string, { stats: DirectoryStats; at: number }>()

/** 新增文件或目录后调用，让下一次读取拿到真实数字。 */
export function invalidateCountCache(): void {
  countCache.clear()
}

/** 按扩展名判断是否为可预览图像，大小写不敏感。 */
export function isImageName(name: string): boolean {
  const dot = name.lastIndexOf('.')
  return dot > 0 && IMAGE_EXTENSIONS.has(name.slice(dot).toLowerCase())
}

function shouldSkipDirectory(name: string): boolean {
  return name.startsWith('.') || SKIP_DIRECTORIES.has(name.toLowerCase())
}

function byName(left: { name: string }, right: { name: string }): number {
  return left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
}

/**
 * 统计目录：图像数递归到底，子目录数只看直属。
 *
 * 图库通常按主题分层，一层目录里往往没有直属图像，只数当前层会让 badge
 * 全是 0。整棵树 700 张图、近百个目录，一次全量遍历只要十几毫秒，
 * 再加一层短命缓存，展开树时不会反复重扫。
 */
async function directoryStats(path: string): Promise<DirectoryStats> {
  const cached = countCache.get(path)
  if (cached && Date.now() - cached.at < COUNT_TTL_MS) return cached.stats

  let images = 0
  let folders = 0
  const subdirectories: string[] = []

  try {
    const entries = await readdir(path, { withFileTypes: true })

    entries.forEach((entry) => {
      if (entry.isFile() && isImageName(entry.name)) {
        images += 1
        return
      }
      // 符号链接一律跳过：指向自身或上级时会把遍历拖进环里
      if (entry.isDirectory() && !shouldSkipDirectory(entry.name)) {
        subdirectories.push(join(path, entry.name))
      }
    })

    folders = subdirectories.length
    const nested = await Promise.all(subdirectories.map((subdirectory) => directoryStats(subdirectory)))
    nested.forEach((stats) => {
      images += stats.images
    })
  } catch {
    // 无权限或正被移动的目录按空目录处理，不阻断整个列表
  }

  const stats: DirectoryStats = { images, folders }
  countCache.set(path, { stats, at: Date.now() })
  return stats
}

async function readImage(path: string, name: string): Promise<LibraryImage | null> {
  try {
    const info = await stat(path)
    return { name, path, size: info.size, modifiedAt: info.mtimeMs }
  } catch {
    return null
  }
}

/** 读取一个目录的直属内容：子目录带递归图像数，图像带大小与修改时间。 */
export async function readListing(root: string, dir: string): Promise<LibraryListing> {
  const entries = await readdir(dir, { withFileTypes: true })

  const directoryNames: string[] = []
  const imageNames: string[] = []

  entries.forEach((entry) => {
    if (entry.isDirectory()) {
      if (!shouldSkipDirectory(entry.name)) directoryNames.push(entry.name)
      return
    }
    if (entry.isFile() && isImageName(entry.name)) imageNames.push(entry.name)
  })

  const folders: LibraryFolder[] = await Promise.all(
    directoryNames.map(async (name) => {
      const path = join(dir, name)
      const stats = await directoryStats(path)
      return { name, path, imageCount: stats.images, folderCount: stats.folders }
    })
  )

  const images = (await Promise.all(imageNames.map((name) => readImage(join(dir, name), name)))).filter(
    (image): image is LibraryImage => image !== null
  )

  return { rootDir: root, path: dir, folders: folders.sort(byName), images: images.sort(byName) }
}
