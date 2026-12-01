<script lang="ts">
  import ChangelogPage from '$lib/pages/ChangelogPage.svelte'
  import ImageManagerPage from '$lib/pages/ImageManagerPage.svelte'
  import LogMonitorPage from '$lib/pages/LogMonitorPage.svelte'
  import SettingsPage from '$lib/pages/SettingsPage.svelte'
  import WorkspacePage from '$lib/pages/WorkspacePage.svelte'
  import { route } from '$lib/stores/route.svelte'
</script>

<!--
  页面分发集中在这里。
  用 if 链而不是组件映射表：.ts 里引用 .svelte 拿不到类型声明，
  而写在这里既保留了类型检查，新增页面也只是加一个分支。
-->
{#if route.active === 'workspace'}
  <WorkspacePage />
{:else if route.active === 'images'}
  <ImageManagerPage />
{:else if route.active === 'logs'}
  <LogMonitorPage />
{:else if route.active === 'settings'}
  <SettingsPage />
{:else}
  <ChangelogPage />
{/if}
