import { existsSync } from 'node:fs'
import type { Dirent } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'
import type { CosSyncConfig, SyncProgress, SyncResult } from '@ipc/contract'
import { imageRootDir } from '../config/config'
import { isImageName } from '../library/listing'
import { appLog, describeError } from '../logging/logger'
import { CosClient, CosError, type RemoteObject } from './cos'

/**
 * 本地图库 → COS 的单向同步。
 *
 * 差集规则照搬 Remotely Save 的 keep_newer：远端没有、体积不同、或远端
 * 写入时间早于本地修改时间，就重传；其余原样跳过。图片文件一旦定稿很少
 * 再改，用「体积 + 修改时间」判断足够，也避免每次同步把整库重算一遍哈希。
 */

/** 两边的时基不同：服务端时间只精确到秒，比较时留一点余量。 */
const MTIME_TOLERANCE_MS = 1500

/** 进度回调节流：几百个对象时逐条推给渲染层会让界面白忙。 */
const PROGRESS_INTERVAL_MS = 80

/** 系统与隐藏目录不参与同步，与图库扫描保持同一套规则。 */
const SKIP_DIRECTORIES = new Set(['$recycle.bin', 'system volume information', 'node_modules'])

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif'
}

interface LocalFile {
  /** 已经拼好前缀的远端键。 */
  readonly key: string
  readonly path: string
  readonly name: string
  readonly size: number
  readonly mtimeMs: number
}

/** 一次同步的输入：进度往哪报、什么时候该停。 */
export interface SyncContext {
  readonly report: (progress: SyncProgress) => void
  readonly canceled: () => boolean
}

function contentTypeOf(name: string): string {
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return 'application/octet-stream'
  return CONTENT_TYPES[name.slice(dot).toLowerCase()] ?? 'application/octet-stream'
}

/** 前缀收敛成「无前导斜杠、有尾随斜杠」的形式，空串表示桶根目录。 */
function normalizePrefix(prefix: string): string {
  const trimmed = prefix.trim().replace(/^\/+/, '').replace(/\/+$/, '')
  return trimmed ? `${trimmed}/` : ''
}

function isEmptyConfig(config: CosSyncConfig): boolean {
  return !config.endpoint || !config.region || !config.bucket || !config.accessKeyId || !config.secretAccessKey
}

/** 递归收集本地图像，键按 POSIX 分隔符拼，跨平台落在桶里都是同一套层级。 */
async function scanLocal(root: string, prefix: string): Promise<LocalFile[]> {
  const files: LocalFile[] = []
  const queue: string[] = [root]

  while (queue.length > 0) {
    const current = queue.shift() as string
    let entries: Dirent[]

    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch (error) {
      appLog.warn('sync', `跳过无法读取的目录 ${current}：${describeError(error)}`)
      continue
    }

    for (const entry of entries) {
      const full = join(current, entry.name)

      if (entry.isDirectory()) {
        if (entry.name.startsWith('.') || SKIP_DIRECTORIES.has(entry.name.toLowerCase())) continue
        queue.push(full)
        continue
      }

      if (!entry.isFile() || !isImageName(entry.name)) continue

      let info
      try {
        info = await stat(full)
      } catch {
        continue
      }

      const rel = relative(root, full).replace(/\\/g, '/')
      files.push({
        key: `${prefix}${rel}`,
        path: full,
        name: entry.name,
        size: info.size,
        mtimeMs: info.mtimeMs
      })
    }
  }

  return files
}

/** 已经存在且足够新的对象不必再传。 */
function isUpToDate(local: LocalFile, remote: RemoteObject | undefined): boolean {
  if (!remote) return false
  if (remote.size !== local.size) return false
  return remote.lastModified + MTIME_TOLERANCE_MS >= local.mtimeMs
}

/**
 * 固定并发数的任务泵。
 *
 * 用队列而不是 Promise.all 一次铺开：同时开几百个请求既不快也更容易被
 * 服务端限流，手机热点下尤其明显。
 */
async function pump<T>(
  tasks: readonly T[],
  concurrency: number,
  worker: (task: T) => Promise<void>,
  canceled: () => boolean
): Promise<void> {
  let cursor = 0
  const width = Math.max(1, Math.min(concurrency, tasks.length))

  await Promise.all(
    Array.from({ length: width }, async () => {
      for (;;) {
        if (canceled()) return
        const index = cursor
        cursor += 1
        if (index >= tasks.length) return
        await worker(tasks[index] as T)
      }
    })
  )
}

function emptyProgress(): SyncProgress {
  return {
    phase: 'scanning',
    total: 0,
    done: 0,
    skipped: 0,
    failed: 0,
    bytesTotal: 0,
    bytesDone: 0,
    current: ''
  }
}

/** 执行一次同步；任何失败都折成 SyncResult，抛异常只留给真正的意外。 */
export async function syncLibrary(config: CosSyncConfig, context: SyncContext): Promise<SyncResult> {
  const startedAt = Date.now()
  const counts = { uploaded: 0, skipped: 0, failed: 0, deleted: 0, bytes: 0 }
  const progress = emptyProgress()
  let lastEmit = 0

  const emit = (patch: Partial<SyncProgress> = {}, force = false): void => {
    Object.assign(progress, patch)
    if (force) lastEmit = 0
    const now = Date.now()
    if (now - lastEmit < PROGRESS_INTERVAL_MS && !force) return
    lastEmit = now
    context.report({ ...progress })
  }

  if (isEmptyConfig(config)) {
    return {
      ok: false,
      code: 'not-configured',
      detail: 'COS 同步参数不完整，请在设置页补齐',
      ...counts,
      elapsedMs: Date.now() - startedAt
    }
  }

  const root = imageRootDir()
  if (!root) {
    return { ok: false, code: 'no-root', ...counts, elapsedMs: Date.now() - startedAt }
  }
  if (!existsSync(root)) {
    return { ok: false, code: 'missing-root', ...counts, elapsedMs: Date.now() - startedAt }
  }

  const prefix = normalizePrefix(config.remotePrefix)
  const client = new CosClient(config)
  const limit = config.skipSizeLargerThan

  try {
    emit({ phase: 'scanning', current: '' }, true)
    const localFiles = await scanLocal(root, prefix)
    appLog.info('sync', `本地扫描完成：${localFiles.length} 张图像，前缀「${prefix || '（桶根）'}」`)

    const oversized = limit > 0 ? localFiles.filter((file) => file.size > limit) : []
    const candidates = limit > 0 ? localFiles.filter((file) => file.size <= limit) : localFiles
    if (oversized.length > 0) {
      appLog.warn('sync', `${oversized.length} 张图像超过体积上限，已跳过`)
    }

    if (context.canceled()) {
      return { ok: false, code: 'canceled', ...counts, elapsedMs: Date.now() - startedAt }
    }

    emit({ phase: 'listing', skipped: oversized.length }, true)
    const remote = await client.list(prefix)
    const remoteByKey = new Map(remote.map((object) => [object.key, object]))

    const pending = candidates.filter((file) => !isUpToDate(file, remoteByKey.get(file.key)))
    const inSync = candidates.length - pending.length

    // 目录占位对象：给控制台留一层可见结构，失败不回滚也不报警
    if (config.generateFolderObject) {
      const folders = new Set<string>()
      localFiles.forEach((file) => {
        const segments = file.key.split('/')
        segments.pop()
        let cursor = ''
        segments.forEach((segment) => {
          cursor = cursor ? `${cursor}/${segment}` : segment
          folders.add(`${cursor}/`)
        })
      })
      for (const folder of folders) {
        if (context.canceled()) break
        if (remoteByKey.has(folder)) continue
        try {
          await client.putFolder(folder)
        } catch (error) {
          appLog.warn('sync', `目录占位对象 ${folder} 写入失败：${describeError(error)}`)
        }
      }
    }

    const bytesTotal = pending.reduce((sum, file) => sum + file.size, 0)
    emit(
      {
        phase: 'uploading',
        total: pending.length,
        skipped: oversized.length + inSync,
        bytesTotal
      },
      true
    )

    if (pending.length > 0) {
      appLog.info(
        'sync',
        `开始上传 ${pending.length} 张（未变化 ${inSync} 张，超限 ${oversized.length} 张）`
      )
    }

    await pump(
      pending,
      config.concurrency,
      async (file) => {
        try {
          const body = await readFile(file.path)
          await client.put(file.key, body, contentTypeOf(file.name))
          counts.uploaded += 1
          counts.bytes += file.size
          emit({ done: counts.uploaded, failed: counts.failed, bytesDone: counts.bytes, current: file.name })
        } catch (error) {
          counts.failed += 1
          // 单张失败不该拖垮整次同步，记下来继续下一张
          appLog.warn('sync', `上传失败 ${file.key}：${describeError(error)}`)
          emit({ failed: counts.failed, current: file.name })
        }
      },
      context.canceled
    )

    if (context.canceled()) {
      appLog.warn('sync', '同步被中止')
      return { ok: false, code: 'canceled', ...counts, elapsedMs: Date.now() - startedAt }
    }

    if (config.deleteRemote) {
      const localKeys = new Set(localFiles.map((file) => file.key))
      const stale = remote.filter((object) => !localKeys.has(object.key) && !object.key.endsWith('/'))

      // 阈值保护：一次删掉大半远端通常意味着本地目录选错了，先停下来问清楚
      const share = remote.length > 0 ? (stale.length / remote.length) * 100 : 0
      if (share > config.protectModifyPercentage) {
        appLog.error(
          'sync',
          `拟删除 ${stale.length}/${remote.length} 个对象（${share.toFixed(1)}%），超过保护阈值 ${config.protectModifyPercentage}%`
        )
        return {
          ok: false,
          code: 'guard',
          detail: `将删除远端 ${stale.length}/${remote.length} 个对象，超过 ${config.protectModifyPercentage}% 保护阈值`,
          ...counts,
          elapsedMs: Date.now() - startedAt
        }
      }

      if (stale.length > 0) {
        emit({ phase: 'deleting', total: stale.length, done: 0 }, true)
        let removed = 0

        await pump(
          stale,
          config.concurrency,
          async (object) => {
            try {
              await client.remove(object.key)
              removed += 1
              counts.deleted += 1
              emit({ done: removed, current: object.key })
            } catch (error) {
              counts.failed += 1
              appLog.warn('sync', `删除失败 ${object.key}：${describeError(error)}`)
              emit({ failed: counts.failed })
            }
          },
          context.canceled
        )
      }
    }

    const elapsedMs = Date.now() - startedAt
    emit({ phase: 'done', current: '' }, true)
    appLog.info(
      'sync',
      `同步完成：上传 ${counts.uploaded}、跳过 ${counts.skipped}、删除 ${counts.deleted}、失败 ${counts.failed}，用时 ${elapsedMs}ms`
    )
    return { ok: true, ...counts, skipped: progress.skipped, elapsedMs }
  } catch (error) {
    const code = error instanceof CosError ? error.code : 'failed'
    appLog.error('sync', `同步失败：${describeError(error)}`)
    emit({ phase: 'failed' }, true)
    return {
      ok: false,
      code,
      detail: error instanceof Error ? error.message : describeError(error),
      ...counts,
      elapsedMs: Date.now() - startedAt
    }
  }
}
