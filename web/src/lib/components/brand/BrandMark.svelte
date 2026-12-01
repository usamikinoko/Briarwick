<script lang="ts">
  import AppLogo from './AppLogo.svelte'
  import { appConfig } from '$lib/stores/app-config.svelte'
</script>

<div class="flex items-center gap-2 pl-2.5 pr-1">
  <AppLogo class="size-4" />
  <span class="text-[12px] font-semibold leading-none tracking-[0.01em] text-foreground/90">
    {appConfig.name}
  </span>
</div>
