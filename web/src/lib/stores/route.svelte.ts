import type { PageId } from '$lib/routes/nav'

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
    if (id !== active) active = id
  }
}
