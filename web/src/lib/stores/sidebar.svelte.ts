import { rememberUsage, usage } from '$lib/stores/usage.svelte'

/**
 * 侧边栏收起状态。
 *
 * 全局单例即可：只有一条侧边栏，收起与否是界面偏好而不是页面数据。
 * 状态跟着 usage 走，关掉再打开还是上次的样子。
 */
let collapsed = $state(false)

export const sidebar = {
  get collapsed(): boolean {
    return collapsed
  },
  toggle(): void {
    collapsed = !collapsed
    rememberUsage({ sidebarCollapsed: collapsed })
  },
  restore(): void {
    collapsed = usage.sidebarCollapsed
  }
}
