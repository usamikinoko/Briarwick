/**
 * 侧边栏收起状态。
 *
 * 全局单例即可：只有一条侧边栏，收起与否是界面偏好而不是页面数据，
 * 因此不做持久化，每次启动回到默认的展开态。
 */

let collapsed = $state(false)

export const sidebar = {
  get collapsed(): boolean {
    return collapsed
  },
  toggle(): void {
    collapsed = !collapsed
  }
}
