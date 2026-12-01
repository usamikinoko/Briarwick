import { fileURLToPath } from 'node:url'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

const resolvePath = (segment: string): string => fileURLToPath(new URL(segment, import.meta.url))

/** Shared module aliases, mirrored in tsconfig `paths`. */
const alias = {
  $lib: resolvePath('./web/src/lib'),
  '@ipc': resolvePath('./pkg/ipc')
}

export default defineConfig({
  main: {
    resolve: { alias },
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: resolvePath('./out/main'),
      rollupOptions: { input: resolvePath('./cmd/main/main.ts') }
    }
  },
  preload: {
    resolve: { alias },
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: resolvePath('./out/preload'),
      rollupOptions: { input: resolvePath('./internal/bridge/preload.ts') }
    }
  },
  renderer: {
    root: resolvePath('./web'),
    resolve: { alias },
    plugins: [svelte()],
    build: {
      outDir: resolvePath('./out/renderer'),
      emptyOutDir: true,
      rollupOptions: { input: resolvePath('./web/index.html') }
    }
  }
})
