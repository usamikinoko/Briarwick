import type {
  LibraryErrorCode,
  LibraryFolder,
  LibraryImage,
  LibraryListing,
  LibraryOutcome
} from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig } from '$lib/stores/app-config.svelte'
import { rememberUsage, usage } from '$lib/stores/usage.svelte'

export type LibraryPhase = 'idle' | 'loading' | 'ready' | 'error'
export type SortMode = 'name' | 'time'

const NOTICE_MS = 2600

let root = $state('')
let listing = $state<LibraryListing | null>(null)
let phase = $state<LibraryPhase>('idle')
let reason = $state<LibraryErrorCode | null>(null)
let sort = $state<SortMode>('name')
let treeOpen = $state(true)
let busy = $state(false)
let notice = $state('')

/** 文件树按需加载：只存已经展开过的目录的子节点。 */
let children = $state<Record<string, readonly LibraryFolder[]>>({})
let expanded = $state<Record<string, boolean>>({})

/** 并发导航时只认最后一次请求，旧响应回来直接丢弃。 */
let token = 0
let noticeTimer: ReturnType<typeof setTimeout> | null = null

function flash(message: string): void {
  notice = message
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice = ''
    noticeTimer = null
  }, NOTICE_MS)
}

function failureText(code: LibraryErrorCode): string {
  switch (code) {
    case 'no-root':
      return '还没有设置图像资源目录'
    case 'missing-root':
      return '目录不存在或无法访问'
    case 'outside-root':
      return '目录不在图像资源目录内'
    case 'invalid-name':
      return '目录名不能为空，也不能包含 \\ / : * ? " < > |'
    case 'exists':
      return '同名目录已经存在'
    case 'no-image':
      return '剪贴板里没有图像'
    default:
      return '操作失败，请稍后重试'
  }
}

function byName(left: { name: string }, right: { name: string }): number {
  return left.name.localeCompare(right.name, 'zh-Hans-CN', { numeric: true, sensitivity: 'base' })
}

/** 目录没有修改时间可用，按时间排序时保持名称顺序即可。 */
function sortedFolders(items: readonly LibraryFolder[], mode: SortMode): LibraryFolder[] {
  return mode === 'name' ? [...items].sort(byName) : [...items]
}

function sortedImages(items: readonly LibraryImage[], mode: SortMode): LibraryImage[] {
  return [...items].sort(mode === 'name' ? byName : (left, right) => right.modifiedAt - left.modifiedAt)
}

/** 分隔符跟随根目录：Windows 下取反斜杠，其余平台按原样。 */
function separatorOf(path: string): string {
  return path.includes('\\') ? '\\' : '/'
}

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/, '')}${separatorOf(base)}${name}`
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

export const library = {
  get root(): string {
    return root
  },
  get rootName(): string {
    return root ? (root.split(/[\\/]/).filter(Boolean).pop() ?? root) : ''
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
  get sort(): SortMode {
    return sort
  },
  get treeOpen(): boolean {
    return treeOpen
  },
  get busy(): boolean {
    return busy
  },
  get notice(): string {
    return notice
  },
  get children(): Record<string, readonly LibraryFolder[]> {
    return children
  },
  get expanded(): Record<string, boolean> {
    return expanded
  },
  get currentPath(): string {
    return listing?.path ?? ''
  },
  get folders(): LibraryFolder[] {
    return sortedFolders(listing?.folders ?? [], sort)
  },
  get images(): LibraryImage[] {
    return sortedImages(listing?.images ?? [], sort)
  },
  get isEmpty(): boolean {
    return phase === 'ready' && (listing?.folders.length ?? 0) === 0 && (listing?.images.length ?? 0) === 0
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
    flash(failureText(reason ?? 'failed'))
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

function applyOutcome(outcome: LibraryOutcome, success: string): boolean {
  if (!outcome.ok) {
    flash(failureText(outcome.code))
    return false
  }

  listing = outcome.listing
  phase = 'ready'
  reason = null
  flash(outcome.added ? success.replace('{}', String(outcome.added)) : success.replace('{}', ''))
  void loadChildren(outcome.listing.path)
  return true
}

/** 新建目录；返回是否成功，页面据此关闭输入框。 */
export async function createFolder(name: string): Promise<boolean> {
  if (!listing) return false

  busy = true
  try {
    const outcome = await bridge.library.createFolder(listing.path, name)
    return applyOutcome(outcome, '已新建目录')
  } catch {
    flash(failureText('failed'))
    return false
  } finally {
    busy = false
  }
}

/** 选图后复制进当前目录；用户取消选择不提示，静默返回。 */
export async function uploadImages(): Promise<void> {
  if (!listing || busy) return

  busy = true
  try {
    const outcome = await bridge.library.upload(listing.path)
    if (!outcome.ok && outcome.detail === 'canceled') return
    applyOutcome(outcome, '已上传 {} 张')
  } catch {
    flash(failureText('failed'))
  } finally {
    busy = false
  }
}

export async function pasteImage(): Promise<void> {
  if (!listing || busy) return

  busy = true
  try {
    applyOutcome(await bridge.library.paste(listing.path), '已粘贴 {} 张')
  } catch {
    flash(failureText('failed'))
  } finally {
    busy = false
  }
}

export function toggleSort(): void {
  sort = sort === 'name' ? 'time' : 'name'
}

export function toggleTree(): void {
  treeOpen = !treeOpen
}

/** 展开或收起树节点，首次展开时按需拉取子目录。 */
export async function toggleExpand(path: string): Promise<void> {
  const next = !expanded[path]
  expanded = { ...expanded, [path]: next }
  if (next && !children[path]) await loadChildren(path)
}
