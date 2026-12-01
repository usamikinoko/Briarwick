import type { LibrarySort, UsageState } from '@ipc/contract'
import { bridge } from '$lib/bridge'

/**
 * 界面状态：上次关在哪个页面、侧边栏是否收起、图库停在哪一层。
 *
 * 与 config.yaml 分家：这里是「这台机器上的使用现场」，由主进程写到
 * userData，不进版本库，也不该出现在用户手写的配置里。
 */
const FALLBACK: UsageState = {
  page: 'workspace',
  sidebarCollapsed: false,
  imageDir: '',
  cardSize: 2,
  sort: 'name-asc'
}

let state = $state<UsageState>(FALLBACK)

export const usage = {
  get page(): string {
    return state.page
  },
  get sidebarCollapsed(): boolean {
    return state.sidebarCollapsed
  },
  get imageDir(): string {
    return state.imageDir
  },
  get cardSize(): number {
    return state.cardSize
  },
  get sort(): LibrarySort {
    return state.sort
  }
}

/** 启动前读一次。失败就按默认值起步，界面不该因为记不住而打不开。 */
export async function hydrateUsage(): Promise<void> {
  try {
    state = await bridge.usage.read()
  } catch {
    state = FALLBACK
  }
}

/** 记录一处改动，整份状态交给主进程合并落盘。 */
export function rememberUsage(patch: Partial<UsageState>): void {
  state = { ...state, ...patch }
  // 跨进程要用普通对象：$state 的代理带不进结构化克隆
  bridge.usage.save({
    page: state.page,
    sidebarCollapsed: state.sidebarCollapsed,
    imageDir: state.imageDir,
    cardSize: state.cardSize,
    sort: state.sort
  })
}
