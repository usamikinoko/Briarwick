<script lang="ts">
  const APP_NAME = 'Briarwick'
</script>

<div class="flex items-center gap-2 pl-3 pr-1">
  <span class="brand-mark">
    <svg viewBox="0 0 64 64" class="size-full" aria-hidden="true">
      <defs>
        <linearGradient id="bw-brand-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#2c3157" />
          <stop offset="1" stop-color="#12121f" />
        </linearGradient>
        <linearGradient id="bw-brand-flame" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0" stop-color="#ffe9bb" />
          <stop offset="1" stop-color="#e8a45c" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill="url(#bw-brand-bg)" />
      <path
        d="M32 11.5c7.7 8.4 11.5 14.4 11.5 19.9C43.5 40 38.4 45.2 32 45.2s-11.5-5.2-11.5-13.8c0-5.5 3.8-11.5 11.5-19.9Z"
        fill="url(#bw-brand-flame)"
      />
    </svg>
  </span>
  <span class="text-[13px] font-semibold leading-none tracking-[0.01em] text-foreground/90">
    {APP_NAME}
  </span>
</div>
