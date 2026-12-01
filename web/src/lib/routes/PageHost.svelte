<script module lang="ts">
  import type { Component } from 'svelte'
  import type { PageId } from '$lib/routes/nav'

  /**
   * 页面按需加载，加载过的留在模块级缓存里。
   *
   * 五个页面各成一块：首屏只下载当前这一个，切页时按需取；
   * 缓存放在模块作用域，页面反复进出不会重复解析同一份代码。
   */
  const loaders: Record<PageId, () => Promise<unknown>> = {
    workspace: () => import('$lib/pages/WorkspacePage.svelte'),
    images: () => import('$lib/pages/ImageManagerPage.svelte'),
    logs: () => import('$lib/pages/LogMonitorPage.svelte'),
    settings: () => import('$lib/pages/SettingsPage.svelte'),
    changelog: () => import('$lib/pages/ChangelogPage.svelte')
  }

  const cache = new Map<PageId, Component>()

  /**
   * 动态导入的形态在不同构建目标下略有差别：有时是模块对象，
   * 有时类型上直接就是组件本身，这里两种都接住。
   */
  function toComponent(module: unknown): Component {
    if (typeof module === 'function') return module as Component
    const candidate = (module as { default?: Component }).default
    return (candidate ?? module) as Component
  }

  function loadPage(id: PageId): Promise<Component> {
    const cached = cache.get(id)
    if (cached) return Promise.resolve(cached)

    return loaders[id]().then((module) => {
      const component = toComponent(module)
      cache.set(id, component)
      return component
    })
  }

  /** 空闲时把其余页面预热进缓存，切页时就不必再等网络与解析。 */
  export function prefetchPages(): void {
    const idle =
      window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 600))
    idle(() => {
      ;(Object.keys(loaders) as PageId[]).forEach((id) => void loadPage(id))
    })
  }
</script>

<script lang="ts">
  import { route } from '$lib/stores/route.svelte'

  // 路由一变就换一个 Promise，{#await} 只认最后一次，旧结果不会盖回界面
  let pending = $derived(loadPage(route.active))
</script>

{#await pending then Page}
  <Page />
{/await}
