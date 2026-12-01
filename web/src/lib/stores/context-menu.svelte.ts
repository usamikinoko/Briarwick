import type { Component } from 'svelte'

/**
 * 右键菜单的全局单例。
 *
 * 树里可能有上百个节点，给每个节点挂一套菜单组件代价太高；这里只保留
 * 一份状态，谁右键就把自己的菜单项交给它，关闭时清空。
 */

export interface ContextMenuItem {
  readonly label: string
  readonly icon?: Component<{ class?: string; strokeWidth?: number }>
  /** 破坏性操作：文字用警示色，提醒这一步不容易撤回。 */
  readonly danger?: boolean
  readonly disabled?: boolean
  readonly onSelect: () => void
}

export type ContextMenuEntry = ContextMenuItem | { readonly separator: true }

interface MenuState {
  readonly open: boolean
  readonly x: number
  readonly y: number
  readonly items: readonly ContextMenuEntry[]
}

const CLOSED: MenuState = { open: false, x: 0, y: 0, items: [] }

let state = $state<MenuState>(CLOSED)

export const contextMenu = {
  get open(): boolean {
    return state.open
  },
  get x(): number {
    return state.x
  },
  get y(): number {
    return state.y
  },
  get items(): readonly ContextMenuEntry[] {
    return state.items
  },
  /** 在鼠标位置弹出菜单；顺带拦掉浏览器默认菜单。 */
  show(event: MouseEvent, items: readonly ContextMenuEntry[]): void {
    if (items.length === 0) return
    event.preventDefault()
    event.stopPropagation()
    state = { open: true, x: event.clientX, y: event.clientY, items }
  },
  hide(): void {
    state = CLOSED
  }
}
