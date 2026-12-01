/**
 * 图像详情页子窗口的全局单例调度。
 *
 * 与右键菜单、对话框同一套思路：页面上同时最多开一张详情，状态集中在一处，
 * 卡片点击就把当前图交给它，关闭时清空。缩放、平移等现场都归子窗口自己管。
 */
import type { LibraryImage } from '@ipc/contract'

let state = $state<LibraryImage | null>(null)

export const imageViewer = {
  get image(): LibraryImage | null {
    return state
  },
  open(image: LibraryImage): void {
    state = image
  },
  close(): void {
    state = null
  }
}
