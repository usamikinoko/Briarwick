<script lang="ts">
  import AppLogo from '$lib/components/brand/AppLogo.svelte'
  import { appConfig } from '$lib/stores/app-config.svelte'
</script>

<div class="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-line px-3">
  <AppLogo class="size-7" />

  <div class="min-w-0">
    <p class="truncate text-[13px] font-semibold leading-tight text-foreground">
      {appConfig.name}
    </p>
    <p class="mt-[3px] truncate font-mono text-[10px] leading-none tracking-tight text-muted-foreground">
      v{appConfig.version}
    </p>
  </div>
</div>
