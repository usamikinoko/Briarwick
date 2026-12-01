/**
 * 悬浮提示气泡。
 *
 * 用 action 而不是包装组件：提示挂在控件自身上，不加额外节点，
 * flex 布局、等高对齐、拖拽区这些细节都不会被一个多余的 span 破坏。
 * 气泡是全局单例，同一时刻只会有一个，DOM 里也只有一个节点。
 */

export type TooltipPlacement = 'auto' | 'top' | 'bottom'

export interface TooltipOptions {
  readonly label: string
  /** 默认 auto：靠近窗口上下边缘时自动翻到另一侧。 */
  readonly placement?: TooltipPlacement
  /** 悬停延迟，键盘聚焦则不等待。 */
  readonly delay?: number
}

const DEFAULT_DELAY_MS = 320
const VIEWPORT_GAP = 8
/** 标题栏占掉的那一条不算可用空间：气泡压在上面会盖住窗口按钮。 */
const SAFE_TOP = 36
/** 箭头离气泡两端的最近距离，太贴边会变成一个孤零零的小三角。 */
const ARROW_INSET = 10

let bubble: HTMLDivElement | null = null
let visible = false

function ensureBubble(): HTMLDivElement {
  if (bubble) return bubble

  const element = document.createElement('div')
  element.className = 'bw-tip'
  element.setAttribute('role', 'tooltip')
  document.body.appendChild(element)
  bubble = element
  return element
}

/**
 * 方向判定看的是「上方还剩多少空间」而不是离顶多远：
 * 标题栏下方的工具栏离顶不远、但气泡比那段空隙还高，翻到下方才不会被裁掉。
 */
function resolvePlacement(
  rect: DOMRect,
  height: number,
  preferred: TooltipPlacement
): 'top' | 'bottom' {
  if (preferred !== 'auto') return preferred

  const above = rect.top - SAFE_TOP
  const below = window.innerHeight - rect.bottom - VIEWPORT_GAP
  if (above >= height) return 'top'
  if (below >= height) return 'bottom'
  return above > below ? 'top' : 'bottom'
}

function place(node: HTMLElement, options: TooltipOptions): void {
  const element = ensureBubble()
  const rect = node.getBoundingClientRect()

  element.textContent = options.label
  element.style.visibility = 'hidden'
  element.classList.add('is-open')

  const size = element.getBoundingClientRect()
  const placement = resolvePlacement(rect, size.height, options.placement ?? 'auto')
  element.dataset.placement = placement

  // 气泡以控件中心为基准摆放，贴到视口边缘时整体内收
  const center = rect.left + rect.width / 2
  const left = Math.min(
    Math.max(center - size.width / 2, VIEWPORT_GAP),
    window.innerWidth - VIEWPORT_GAP - size.width
  )

  // 箭头单独再算一次：气泡被内收后，箭头仍要指回控件中心，而不是跟着偏
  const arrow = Math.min(Math.max(center - left, ARROW_INSET), size.width - ARROW_INSET)
  element.style.setProperty('--tip-arrow-x', `${Math.round(arrow)}px`)

  const top =
    placement === 'bottom' ? rect.bottom + VIEWPORT_GAP : rect.top - size.height - VIEWPORT_GAP

  element.style.left = `${Math.round(left)}px`
  element.style.top = `${Math.round(Math.max(top, SAFE_TOP))}px`
  element.style.visibility = ''
}

function show(node: HTMLElement, options: TooltipOptions): void {
  if (!options.label) return
  place(node, options)
  visible = true
  requestAnimationFrame(() => {
    if (visible) bubble?.classList.add('is-visible')
  })
}

function hide(): void {
  visible = false
  if (!bubble) return
  bubble.classList.remove('is-visible')
  bubble.classList.remove('is-open')
}

/** Svelte action：`use:tooltip={'文案'}` 或 `use:tooltip={{ label, placement }}`。 */
export function tooltip(node: HTMLElement, input: string | TooltipOptions | undefined) {
  let options: TooltipOptions = typeof input === 'string' ? { label: input } : (input ?? { label: '' })
  let timer: ReturnType<typeof setTimeout> | null = null

  const clear = (): void => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  }

  const onEnter = (): void => {
    clear()
    timer = setTimeout(() => show(node, options), options.delay ?? DEFAULT_DELAY_MS)
  }

  const onFocus = (): void => {
    clear()
    show(node, options)
  }

  const onLeave = (): void => {
    clear()
    hide()
  }

  // 鼠标按下、滚动、窗口尺寸变化都会让气泡错位，直接收起来最干净
  const onViewportChange = (): void => {
    clear()
    hide()
  }

  node.addEventListener('mouseenter', onEnter)
  node.addEventListener('mouseleave', onLeave)
  node.addEventListener('focus', onFocus)
  node.addEventListener('blur', onLeave)
  node.addEventListener('mousedown', onLeave)

  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
  window.addEventListener('blur', onViewportChange)

  return {
    update(next: string | TooltipOptions | undefined): void {
      options = typeof next === 'string' ? { label: next } : (next ?? { label: '' })
      if (visible) place(node, options)
    },
    destroy(): void {
      clear()
      hide()
      node.removeEventListener('mouseenter', onEnter)
      node.removeEventListener('mouseleave', onLeave)
      node.removeEventListener('focus', onFocus)
      node.removeEventListener('blur', onLeave)
      node.removeEventListener('mousedown', onLeave)
      window.removeEventListener('scroll', onViewportChange, true)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('blur', onViewportChange)
    }
  }
}
