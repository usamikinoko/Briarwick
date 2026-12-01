import type {
  LibraryActionResult,
  LibraryErrorCode,
  LibraryFolder,
  LibraryImage,
  LibraryListing,
  LibraryOutcome,
  LibrarySort
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig } from '$lib/stores/app-config.svelte'
import { askCompress } from '$lib/stores/dialog.svelte'
import {
  dismissMessage,
  pushMessage,
  updateMessage,
  type MessageTone
} from '$lib/stores/message.svelte'
import { rememberUsage, usage } from '$lib/stores/usage.svelte'
import { formatFileSize } from '$lib/utils/format'

export type LibraryPhase = 'idle' | 'loading' | 'ready' | 'error'
export type { LibrarySort }

/** 常规操作反馈的停留时间：比默认 4 秒短一点，改个名字不必占那么久。 */
const NOTICE_MS = 3000

/** 卡片尺寸五档，取「最小列宽」而不是固定宽度，栅格仍然自适应。 */
const CARD_STEPS = [104, 124, 148, 178, 216] as const

const SORT_ORDER: readonly LibrarySort[] = ['name-asc', 'name-desc', 'count-asc', 'count-desc']

const SORT_LABELS: Record<LibrarySort, string> = {
  'name-asc': '按名称正序',
  'name-desc': '按名称逆序',
  'count-asc': '按数量正序',
  'count-desc': '按数量逆序'
}

let root = $state('')
let listing = $state<LibraryListing | null>(null)
let phase = $state<LibraryPhase>('idle')
let reason = $state<LibraryErrorCode | null>(null)
let sort = $state<LibrarySort>('name-asc')
let cardSize = $state(2)
let treeOpen = $state(true)
let busy = $state(false)

/** 文件树按需加载：只存已经展开过的目录的子节点。 */
let children = $state<Record<string, readonly LibraryFolder[]>>({})
let expanded = $state<Record<string, boolean>>({})

/** 并发导航时只认最后一次请求，旧响应回来直接丢弃。 */
let token = 0

/** 操作反馈统一走全局消息，页面里不再自己摆一条提示。 */
function flash(message: string, tone: MessageTone = 'success'): void {
  pushMessage({ title: message, tone, duration: NOTICE_MS })
}

function failureText(code: LibraryErrorCode, detail?: string): string {
  // 剪贴板被别的程序占着时系统会拒绝写入，这类失败重试一次通常就好
  if (detail === 'clipboard') return '剪贴板正被其他程序占用，请稍后再试'

  switch (code) {
    case 'no-root':
      return '还没有设置图像资源目录'
    case 'missing-root':
      return '目录不存在或无法访问'
    case 'outside-root':
      return '目录不在图像资源目录内'
    case 'invalid-name':
      return '名称不能为空，也不能包含 \\ / : * ? " < > |'
    case 'exists':
      return '同名项目已经存在'
    case 'no-image':
      return '剪贴板里没有图像'
    default:
      return '操作失败，请稍后重试'
  }
}

function byName(left: { name: string }, right: { name: string }): number {
  return left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
}

/** 目录按名称或按目录内的图像总数排，同值时回落到名称，顺序才稳定。 */
function folderComparator(mode: LibrarySort): (left: LibraryFolder, right: LibraryFolder) => number {
  switch (mode) {
    case 'name-desc':
      return (left, right) => byName(right, left)
    case 'count-asc':
      return (left, right) => left.imageCount - right.imageCount || byName(left, right)
    case 'count-desc':
      return (left, right) => right.imageCount - left.imageCount || byName(left, right)
    default:
      return byName
  }
}

/** 图像没有「子文件数」这个维度，只跟着正逆方向走。 */
function imageComparator(mode: LibrarySort): (left: LibraryImage, right: LibraryImage) => number {
  return mode.endsWith('desc') ? (left, right) => byName(right, left) : byName
}

function sortedFolders(items: readonly LibraryFolder[], mode: LibrarySort): LibraryFolder[] {
  return [...items].sort(folderComparator(mode))
}

/** 分隔符跟随根目录：Windows 下取反斜杠，其余平台按原样。 */
function separatorOf(path: string): string {
  return path.includes('\\') ? '\\' : '/'
}

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/, '')}${separatorOf(base)}${name}`
}

function parentOf(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  return index > 0 ? normalized.slice(0, index) : normalized
}

function nameOf(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  return index >= 0 ? normalized.slice(index + 1) : normalized
}

const lowered = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()

/** path 是否就是 base 或位于 base 之下：改目录名后要据此决定去哪。 */
function isUnder(path: string, base: string): boolean {
  if (!path || !base) return false
  const current = lowered(path)
  const parent = lowered(base)
  return current === parent || current.startsWith(`${parent}${separatorOf(base)}`)
}

/** 把 path 的 base 前缀换成 next，用于重命名/移动后仍停在同一层。 */
function rewritePath(path: string, base: string, next: string): string {
  const tail = path.slice(base.replace(/[\\/]+$/, '').length)
  return `${next}${tail}`
}

function relativeNames(base: string, target: string): string[] {
  const normalizedBase = base.replace(/[\\/]+$/, '')
  if (target.toLowerCase() === normalizedBase.toLowerCase()) return []
  const tail = target.slice(normalizedBase.length).replace(/^[\\/]+/, '')
  return tail.split(/[\\/]+/).filter(Boolean)
}

/** 读取一个目录并落进状态；失败时记录原因而不是抛出去。 */
async function load(path: string): Promise<LibraryOutcome | null> {
  const current = ++token
  phase = 'loading'

  try {
    const outcome = await bridge.library.listing(path)
    if (current !== token) return null

    if (!outcome.ok) {
      listing = null
      reason = outcome.code
      phase = 'error'
      return outcome
    }

    listing = outcome.listing
    root = outcome.listing.rootDir
    reason = null
    phase = 'ready'
    return outcome
  } catch {
    if (current === token) {
      listing = null
      reason = 'failed'
      phase = 'error'
    }
    return null
  }
}

/** 展开目录时加载它的子目录；结果按路径缓存，收起再展开不会重新请求。 */
async function loadChildren(path: string): Promise<void> {
  try {
    const outcome = await bridge.library.listing(path)
    if (!outcome.ok) return
    children = { ...children, [path]: outcome.listing.folders }
  } catch {
    // 单个目录读失败不影响树的其余部分
  }
}

/** 让当前路径在树里逐级可见：祖先节点展开并加载。 */
async function reveal(path: string): Promise<void> {
  const names = relativeNames(root, path)
  let cursor = root
  for (const name of names) {
    expanded = { ...expanded, [cursor]: true }
    if (!children[cursor]) await loadChildren(cursor)
    cursor = joinPath(cursor, name)
  }
  expanded = { ...expanded, [path]: expanded[path] ?? false }
}

/** 所有处于展开状态的节点，结构变动后要按这份清单重新取一遍。 */
function openPaths(): string[] {
  return Object.keys(expanded).filter((path) => expanded[path])
}

/**
 * 目录结构变动后的收尾。
 *
 * 改名、删除、移动会让一大片路径失效，与其逐个猜哪几个缓存脏了，
 * 不如把树缓存整个丢掉，再按当前展开状态重取一遍。
 */
async function syncTree(target: string): Promise<void> {
  const before = openPaths()
  children = {}
  expanded = {}

  const outcome = await load(target)
  // 目标目录已经不在了（比如刚把它删掉），退回根目录而不是停在错误页
  if (!outcome || !outcome.ok) await load(root)

  const resolved = listing?.path ?? root
  rememberUsage({ imageDir: resolved })
  await reveal(resolved)

  // 原来摊开的那些分支保持摊开：改一个名字不该让整棵树缩回去
  if (before.length > 0) {
    const next = { ...expanded }
    before.forEach((path) => {
      next[path] = true
    })
    expanded = next
  }

  await Promise.all([...new Set([root, ...before, resolved])].map(loadChildren))
}

export const library = {
  get root(): string {
    return root
  },
  get rootName(): string {
    return root ? (root.split(/[\\/]/).filter(Boolean).pop() ?? root) : ''
  },
  /**
   * 整个图库的图像总数：根目录直属图像，加上所有子目录递归到底的计数。
   * 只有停在根目录一层时才算得准，切到子目录后依然展示根目录全量。
   */
  get rootImageCount(): number {
    if (!listing) return 0
    return listing.images.length + listing.folders.reduce((sum, folder) => sum + folder.imageCount, 0)
  },
  get listing(): LibraryListing | null {
    return listing
  },
  get phase(): LibraryPhase {
    return phase
  },
  get reason(): LibraryErrorCode | null {
    return reason
  },
  get sort(): LibrarySort {
    return sort
  },
  get sortLabel(): string {
    return SORT_LABELS[sort]
  },
  get cardSize(): number {
    return cardSize
  },
  /** 当前档位对应的最小列宽，交给栅格的 minmax 用。 */
  get gridMin(): number {
    return CARD_STEPS[cardSize] ?? CARD_STEPS[2]
  },
  get cardSizeLabel(): string {
    return `卡片尺寸 ${cardSize + 1}/${CARD_STEPS.length}`
  },
  get treeOpen(): boolean {
    return treeOpen
  },
  get busy(): boolean {
    return busy
  },
  get children(): Record<string, readonly LibraryFolder[]> {
    return children
  },
  get expanded(): Record<string, boolean> {
    return expanded
  },
  /** 根节点一层始终可见，不算「展开状态」，否则按钮一进来就显示「收起全部」。 */
  get anyExpanded(): boolean {
    return Object.entries(expanded).some(([path, open]) => open && path !== root)
  },
  get currentPath(): string {
    return listing?.path ?? ''
  },
  get folders(): LibraryFolder[] {
    return sortedFolders(listing?.folders ?? [], sort)
  },
  get images(): LibraryImage[] {
    return [...(listing?.images ?? [])].sort(imageComparator(sort))
  },
  get isEmpty(): boolean {
    return phase === 'ready' && (listing?.folders.length ?? 0) === 0 && (listing?.images.length ?? 0) === 0
  },
  /** 树节点同样按当前方式排列，否则切了排序只有右半边在变。 */
  childrenOf(path: string): LibraryFolder[] {
    return sortedFolders(children[path] ?? [], sort)
  },
  /** 面包屑：根目录固定第一段，其后按层级逐段可点。 */
  get crumbs(): { name: string; path: string }[] {
    if (!root) return []
    const names = listing ? relativeNames(root, listing.path) : []
    const trail = [{ name: this.rootName, path: root }]
    let cursor = root
    names.forEach((name) => {
      cursor = joinPath(cursor, name)
      trail.push({ name, path: cursor })
    })
    return trail
  }
}

/** 首次进入图库：读根目录，并尝试回到上次停留的那一层。 */
export async function openLibrary(): Promise<void> {
  const configured = appConfig.imageRoot
  root = configured
  children = {}
  expanded = {}
  sort = usage.sort
  cardSize = usage.cardSize

  if (!configured) {
    listing = null
    reason = 'no-root'
    phase = 'error'
    return
  }

  const remembered = usage.imageDir
  const target = remembered && remembered.toLowerCase().startsWith(configured.toLowerCase()) ? remembered : configured

  const outcome = await load(target)
  if (outcome && !outcome.ok && target !== configured) {
    // 上次的目录可能已被删除，退回根目录而不是停在错误页
    await load(configured)
  }

  const resolved = listing?.path ?? configured
  await reveal(resolved)
  if (!children[resolved]) await loadChildren(resolved)
}

/** 跳转到目录并记住位置；失败时回到原处。 */
export async function navigate(path: string): Promise<void> {
  if (!path || path === listing?.path) return

  const outcome = await load(path)
  if (!outcome || !outcome.ok) {
    flash(failureText(reason ?? 'failed'), 'error')
    return
  }

  rememberUsage({ imageDir: path })
  await reveal(path)
}

/** 重新读取当前目录，用于上传、粘贴、新建之后刷新。 */
export async function refresh(): Promise<void> {
  if (!listing) {
    await openLibrary()
    return
  }
  await load(listing.path)
}

/** 让写操作统一走一遍忙碌标记与异常兜底。 */
async function perform<T extends LibraryActionResult>(
  run: () => Promise<T>
): Promise<T | null> {
  busy = true
  try {
    const result = await run()
    if (!result.ok) flash(failureText(result.code, result.detail), 'error')
    return result
  } catch {
    flash(failureText('failed'), 'error')
    return null
  } finally {
    busy = false
  }
}

/** 在指定目录下新建子目录；成功返回新目录路径，方便调用方自动展开。 */
export async function createFolderIn(dir: string, name: string): Promise<string | null> {
  let created: string | null = null

  busy = true
  try {
    const outcome = await bridge.library.createFolder(dir, name)
    if (!outcome.ok) {
      flash(failureText(outcome.code, outcome.detail), 'error')
      return null
    }

    // 只改了某一个目录，不必整棵树重读：把那一层的缓存换成新列表即可
    created = joinPath(dir, name.trim())
    if (lowered(dir) === lowered(listing?.path ?? '')) {
      listing = outcome.listing
      phase = 'ready'
      reason = null
    }
    children = { ...children, [dir]: outcome.listing.folders }
    flash('已新建目录')
    return created
  } catch {
    flash(failureText('failed'), 'error')
    return null
  } finally {
    busy = false
  }
}

export async function renameFolder(path: string, name: string): Promise<boolean> {
  const result = await perform(() => bridge.library.renameFolder(path, name))
  if (!result?.ok) return false

  const next = joinPath(parentOf(path), name.trim())
  const target = isUnder(listing?.path ?? '', path) ? rewritePath(listing?.path ?? '', path, next) : (listing?.path ?? root)
  await syncTree(target)
  flash('已重命名')
  return true
}

export async function deleteFolder(path: string): Promise<boolean> {
  const result = await perform(() => bridge.library.deleteFolder(path))
  if (!result?.ok) return false

  const target = isUnder(listing?.path ?? '', path) ? parentOf(path) : (listing?.path ?? root)
  await syncTree(target)
  flash('已移到回收站')
  return true
}

export async function moveFolder(source: string, targetDir: string): Promise<boolean> {
  const result = await perform(() => bridge.library.moveFolder(source, targetDir))
  if (!result?.ok) return false

  const next = joinPath(targetDir, nameOf(source))
  const target = isUnder(listing?.path ?? '', source)
    ? rewritePath(listing?.path ?? '', source, next)
    : (listing?.path ?? root)
  await syncTree(target)
  flash('已移动')
  return true
}

export async function renameImage(path: string, name: string): Promise<boolean> {
  const result = await perform(() => bridge.library.renameImage(path, name))
  if (!result?.ok) return false

  await syncTree(listing?.path ?? root)
  flash('已重命名')
  return true
}

export async function deleteImage(path: string): Promise<boolean> {
  const result = await perform(() => bridge.library.deleteImage(path))
  if (!result?.ok) return false

  await syncTree(listing?.path ?? root)
  flash('已移到回收站')
  return true
}

export async function copyImage(path: string): Promise<void> {
  const result = await perform(() => bridge.library.copyImage(path))
  if (result?.ok) flash('已复制到剪贴板')
}

/** 选图后复制进当前目录；用户取消选择不提示，静默返回。 */
export async function uploadImages(): Promise<void> {
  if (!listing || busy) return

  busy = true
  try {
    const preview = await bridge.library.uploadPreview(listing.path)
    if (preview.canceled || preview.files.length === 0) return

    const limit = appConfig.maxUploadBytes
    const oversized = preview.files.filter((file) => file.size > limit).length
    const compress = oversized > 0 ? await confirmCompress(oversized, limit) : false
    if (oversized > 0 && !compress) return

    await importWithProgress('upload', preview.dir, preview.files, { compress })
  } catch {
    flash(failureText('failed'), 'error')
  } finally {
    busy = false
  }
}

export async function pasteImage(): Promise<void> {
  if (!listing || busy) return

  busy = true
  try {
    const preview = await bridge.library.pastePreview()
    if (!preview.ok) {
      flash(failureText(preview.code), 'error')
      return
    }

    const limit = appConfig.maxUploadBytes
    const compress = preview.size > limit ? await confirmCompress(1, limit) : false
    if (preview.size > limit && !compress) return

    await importWithProgress('paste', listing.path, [], { compress })
  } catch {
    flash(failureText('failed'), 'error')
  } finally {
    busy = false
  }
}

/** 超限时弹询问框，返回是否压缩；点外部或放弃都视为 false。 */
async function confirmCompress(oversizedCount: number, limit: number): Promise<boolean> {
  const decision = await askCompress({
    title: '图像体积超出上限',
    message: `${oversizedCount} 张图像超过 ${formatFileSize(limit)} 上限。压缩后将统一转为 PNG 并尽量贴近该体积，是否压缩后添加？`
  })
  return decision === 'compress'
}

/** 压缩导入：弹一条带进度条的消息，导入完成后改期到 4 秒再销毁。 */
async function importWithProgress(
  kind: 'upload' | 'paste',
  dir: string,
  files: readonly { path: string; name: string; size: number }[],
  options: { compress: boolean }
): Promise<void> {
  const messageId = pushMessage({
    title: options.compress ? '正在压缩图像' : '正在导入图像',
    description: options.compress ? '压缩并转为 PNG…' : '复制到图库…',
    progress: 0,
    duration: 0
  })

  const unsubscribe = bridge.library.onImportProgress((progress) => {
    const ratio = progress.total > 0 ? progress.done / progress.total : 0
    updateMessage(messageId, {
      progress: ratio,
      description: options.compress
        ? `压缩 ${progress.done}/${progress.total}${progress.current ? ` · ${progress.current}` : ''}`
        : `导入 ${progress.done}/${progress.total}`
    })
  })

  try {
    const outcome =
      kind === 'upload'
        ? await bridge.library.importUpload(dir, files, options)
        : await bridge.library.importPaste(dir, options)

    unsubscribe()

    if (!outcome.ok) {
      dismissMessage(messageId)
      flash(failureText(outcome.code, outcome.detail), 'error')
      return
    }

    updateMessage(messageId, {
      title: options.compress ? '已压缩并导入' : '已导入',
      description: '',
      tone: 'success',
      progress: 1,
      duration: 4000
    })

    listing = outcome.listing
    phase = 'ready'
    reason = null
    void loadChildren(outcome.listing.path)
  } catch {
    unsubscribe()
    dismissMessage(messageId)
    flash(failureText('failed'), 'error')
  }
}

/** 名称正序 → 名称逆序 → 数量正序 → 数量逆序，循环切换。 */
export function cycleSort(): void {
  const index = SORT_ORDER.indexOf(sort)
  sort = SORT_ORDER[(index + 1) % SORT_ORDER.length]
  rememberUsage({ sort })
}

export function cycleCardSize(): void {
  cardSize = (cardSize + 1) % CARD_STEPS.length
  rememberUsage({ cardSize })
}

export function toggleTree(): void {
  treeOpen = !treeOpen
}

/** 一次性展开所有含子目录的节点：逐层读，已经缓存过的直接跳过。 */
export async function expandAll(): Promise<void> {
  if (!root) return

  const next: Record<string, boolean> = {}
  const queue: string[] = [root]

  while (queue.length > 0) {
    const dir = queue.shift() as string
    next[dir] = true
    if (!children[dir]) await loadChildren(dir)
    for (const folder of children[dir] ?? []) {
      if (folder.folderCount > 0) queue.push(folder.path)
    }
  }

  expanded = next
}

export function collapseAll(): void {
  expanded = {}
}

/** 顶端那个按钮一次管全树：有任何一层展开就收，全收着就展开。 */
export async function toggleExpandAll(): Promise<void> {
  if (library.anyExpanded) {
    collapseAll()
    return
  }
  await expandAll()
}

/** 展开或收起树节点，首次展开时按需拉取子目录。 */
export async function toggleExpand(path: string): Promise<void> {
  const next = !expanded[path]
  expanded = { ...expanded, [path]: next }
  if (next && !children[path]) await loadChildren(path)
}
