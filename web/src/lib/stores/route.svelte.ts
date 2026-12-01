import type { PageId } from '$lib/routes/nav'
import { NAV_ITEMS, SPECIAL_ITEMS } from '$lib/routes/nav'
import { rememberUsage, usage } from '$lib/stores/usage.svelte'

const PAGES = [...NAV_ITEMS, ...SPECIAL_ITEMS].map((item) => item.id)

function isPageId(value: string): value is PageId {
  return (PAGES as string[]).includes(value)
}

let active = $state<PageId>('workspace')

/**
 * 当前页面。
 *
 * 界面只有一层导航，用状态而不是路由表就够了：
 * 无需 URL、无需守卫，切换只是换一个组件。
 */
export const route = {
  get active(): PageId {
    return active
  },
  go(id: PageId): void {
    if (id === active) return
    active = id
    rememberUsage({ page: id })
  },
  /** 读取上次退出时的页面；存进来的值可能来自旧版本，认不出就落回工作区。 */
  restore(): void {
    if (isPageId(usage.page)) active = usage.page
  }
}
