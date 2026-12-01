/**
 * 右键菜单的全局单例。
 *
 * 树里可能有上百个节点，给每个节点挂一套菜单组件代价太高；这里只保留
 * 一份状态，谁右键就把自己的菜单项交给它，关闭时清空。
 *
 * 菜单项一律平级：不带图标、不带分隔线、不带强调色，靠文字本身区分。
 */

export interface ContextMenuItem {
  readonly label: string
  readonly disabled?: boolean
  readonly onSelect: () => void
}

/** 调用处统一用这个名字，日后若要重新引入分组也不必改所有调用点。 */
export type ContextMenuEntry = ContextMenuItem

interface MenuState {
  readonly open: boolean
  readonly x: number
  readonly y: number
  readonly items: readonly ContextMenuItem[]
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
  get items(): readonly ContextMenuItem[] {
    return state.items
  },
  /** 在鼠标位置弹出菜单；顺带拦掉浏览器默认菜单。 */
  show(event: MouseEvent, items: readonly ContextMenuItem[]): void {
    if (items.length === 0) return
    event.preventDefault()
    event.stopPropagation()
    state = { open: true, x: event.clientX, y: event.clientY, items }
  },
  hide(): void {
    state = CLOSED
  }
}
