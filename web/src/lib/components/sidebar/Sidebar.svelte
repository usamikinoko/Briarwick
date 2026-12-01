<script lang="ts">
  import { NAV_ITEMS, SPECIAL_ITEMS } from '$lib/routes/nav'
  import SidebarHeader from './SidebarHeader.svelte'
  import SidebarNav from './SidebarNav.svelte'
</script>

<aside class="flex w-[208px] shrink-0 flex-col border-r border-line bg-surface" aria-label="侧边导航">
  <SidebarHeader />

  <SidebarNav items={NAV_ITEMS} label="页面导航" class="px-2 pt-2" />

  <!-- 撑开中间空白，把特殊导航压到底部，位置不随页面数量变化 -->
  <div class="flex-1" aria-hidden="true"></div>

  <SidebarNav items={SPECIAL_ITEMS} label="特殊导航" class="border-t border-line px-2 py-2" />
</aside>
