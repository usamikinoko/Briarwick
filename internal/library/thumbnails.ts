import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'

/**
 * 缩略图缓存。
 *
 * 原图直接交给渲染层会把整张解码位图压进 GPU 内存：4000×3000 约 48MB，
 * 一屏二十张就上 GB。这里用 libvips 在主进程里按需缩放并落盘缓存，
 * 渲染层拿到的永远是几百 KB 的成品。
 *
 * 之所以不用 Electron 自带的 nativeImage：它对 webp/avif 支持取决于系统
 * 缩略图提供程序，取不到时会退回「整图解码」，位图留在进程堆里迟迟不释放；
 * sharp 走的是流式解码，内存由 libvips 自己管，处理完立刻归还。
 */
const CACHE_DIR_NAME = 'thumbnail-cache'
const MIN_WIDTH = 48
const MAX_WIDTH = 640
/** 同时生成的数量上限：解码是 CPU 密集操作，放开了会把主进程拖住。 */
const CONCURRENCY = 3

/** sharp 的类型形状：模块默认导出就是可调用的工厂函数。 */
type Sharp = typeof import('sharp')['default']

/**
 * sharp 连同一整套 libvips 一起加载，常驻内存约 30MB。
 * 只有真的要出图时才需要它，所以推迟到第一次取图再加载，
 * 从不打开图像页的用户完全不必付这笔开销。
 */
let sharpModule: Promise<Sharp> | null = null

function loadSharp(): Promise<Sharp> {
  sharpModule ??= import('sharp').then((module) => {
    const sharp = module.default
    // 关掉库自带的缓存与多线程：缓存会在进程里越攒越多，
    // 并发由下面的信号量统一控制，比让它按核数开线程更可控
    sharp.cache(false)
    sharp.concurrency(1)
    return sharp
  })
  return sharpModule
}

let active = 0
const waiting: (() => void)[] = []

function cacheDir(): string {
  return join(app.getPath('userData'), CACHE_DIR_NAME)
}

function clampWidth(width: number): number {
  if (!Number.isFinite(width)) return 320
  return Math.min(Math.max(Math.round(width), MIN_WIDTH), MAX_WIDTH)
}

function cacheFile(file: string, width: number, stamp: number): string {
  const digest = createHash('sha1').update(`${file}|${stamp}|${width}`).digest('hex')
  return join(cacheDir(), `${digest}.png`)
}

async function acquire(): Promise<void> {
  if (active < CONCURRENCY) {
    active += 1
    return
  }

  // 排队等待的请求由 release 唤醒，并在放行时自己占一个名额
  await new Promise<void>((resolve) => {
    waiting.push(() => {
      active += 1
      resolve()
    })
  })
}

function release(): void {
  active = Math.max(active - 1, 0)
  const next = waiting.shift()
  if (next) next()
}

/** 缩放成正方形内的缩略图；不放大，按 EXIF 摆正，动图只取首帧。 */
async function createThumbnail(file: string, width: number): Promise<Buffer | null> {
  try {
    const sharp = await loadSharp()
    return await sharp(file, { failOn: 'none', pages: 1 })
      .rotate()
      .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9 })
      .toBuffer()
  } catch {
    return null
  }
}

/** 取缩略图路径；缓存未命中时生成并落盘，同一张图只会生成一次。 */
export async function ensureThumbnail(file: string, requestedWidth: number): Promise<string | null> {
  const width = clampWidth(requestedWidth)
  const info = await stat(file)
  const target = cacheFile(file, width, info.mtimeMs)

  if (existsSync(target)) return target

  await acquire()
  try {
    if (existsSync(target)) return target

    const buffer = await createThumbnail(file, width)
    if (!buffer) return null

    await mkdir(cacheDir(), { recursive: true })
    await writeFile(target, buffer)
    return target
  } catch {
    return null
  } finally {
    release()
  }
}

/** 应用启动时确保缓存目录存在，避免第一次取图时多一次建目录的开销。 */
export function prepareThumbnailCache(): void {
  void mkdir(cacheDir(), { recursive: true }).catch(() => {
    // 建不出来不影响功能，取图时还会再试
  })
}
