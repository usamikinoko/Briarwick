import type { Component } from 'svelte'
import type { LucideProps } from '@lucide/svelte'
import Image from '@lucide/svelte/icons/image'
import LayoutGrid from '@lucide/svelte/icons/layout-grid'
import NotebookPen from '@lucide/svelte/icons/notebook-pen'
import ScrollText from '@lucide/svelte/icons/scroll-text'
import Settings from '@lucide/svelte/icons/settings'

/** 页面标识，导航与页面组件表共用同一份联合类型，漏配会在编译期报错。 */
export type PageId = 'workspace' | 'images' | 'logs' | 'settings' | 'changelog'

export interface NavItem {
  readonly id: PageId
  readonly label: string
  readonly icon: Component<LucideProps>
}

/** 顶部页面导航：日常功能入口。 */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'workspace', label: '工作区', icon: LayoutGrid },
  { id: 'images', label: '图像管理', icon: Image },
  { id: 'logs', label: '日志监控', icon: ScrollText }
]

/** 底部特殊导航：与主功能分开贴着侧边栏底部，设置放在最下方。 */
export const SPECIAL_ITEMS: readonly NavItem[] = [
  { id: 'changelog', label: '开发日志', icon: NotebookPen },
  { id: 'settings', label: '设置', icon: Settings }
]
