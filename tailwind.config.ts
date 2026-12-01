import type { Config } from 'tailwindcss'

const withOpacity = (variable: string): string => `hsl(var(${variable}) / <alpha-value>)`

export default {
  content: ['./web/index.html', './web/src/**/*.{svelte,ts}'],
  theme: {
    extend: {
      colors: {
        background: withOpacity('--background'),
        foreground: withOpacity('--foreground'),
        surface: {
          DEFAULT: withOpacity('--surface'),
          raised: withOpacity('--surface-raised')
        },
        line: {
          DEFAULT: withOpacity('--line'),
          strong: withOpacity('--line-strong')
        },
        muted: {
          DEFAULT: withOpacity('--muted'),
          foreground: withOpacity('--muted-foreground')
        },
        popover: {
          DEFAULT: withOpacity('--popover'),
          foreground: withOpacity('--popover-foreground')
        },
        primary: {
          DEFAULT: withOpacity('--primary'),
          foreground: withOpacity('--primary-foreground')
        },
        accent: {
          DEFAULT: withOpacity('--accent'),
          foreground: withOpacity('--accent-foreground')
        },
        destructive: {
          DEFAULT: withOpacity('--destructive'),
          foreground: withOpacity('--destructive-foreground')
        },
        info: withOpacity('--info'),
        warn: withOpacity('--warn'),
        tip: {
          DEFAULT: withOpacity('--tip'),
          foreground: withOpacity('--tip-foreground')
        },
        ring: withOpacity('--ring')
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)'
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI Variable Text', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['Cascadia Mono', 'JetBrains Mono', 'SF Mono', 'Consolas', 'monospace']
      },
      zIndex: {
        chrome: '40',
        overlay: '50',
        viewer: '60'
      }
    }
  },
  plugins: []
} satisfies Config
