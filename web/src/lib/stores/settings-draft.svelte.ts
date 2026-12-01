import { bridge } from '$lib/bridge'
import { appConfig, saveAppConfig } from '$lib/stores/app-config.svelte'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** 比较时忽略尾部斜杠：用户手输 `E:\a\` 与 `E:\a` 是同一个目录。 */
function normalize(path: string): string {
  return path.trim().replace(/[\\/]+$/, '').toLowerCase()
}

let draftRoot = $state('')
let state = $state<SaveState>('idle')

export const settingsDraft = {
  get imageRoot(): string {
    return draftRoot
  },
  /** 有改动才让「确认」可用，避免一次无意义的写盘。 */
  get dirty(): boolean {
    return normalize(draftRoot) !== normalize(appConfig.imageRoot)
  },
  get state(): SaveState {
    return state
  }
}

/** 进入设置页时用生效值铺一遍草稿。 */
export function resetDraft(): void {
  draftRoot = appConfig.imageRoot
  state = 'idle'
}

export function setImageRoot(path: string): void {
  draftRoot = path
  state = 'idle'
}

/** 弹目录选择框，用户取消则保持原值。 */
export async function pickImageRoot(): Promise<void> {
  const picked = await bridge.library.pickFolder()
  if (picked) setImageRoot(picked)
}

/** 撤销当前改动：草稿回到生效值。 */
export function cancelDraft(): void {
  resetDraft()
}

/** 把草稿写成生效配置；失败时保留草稿，用户还能改完再试。 */
export async function commitDraft(): Promise<boolean> {
  if (!settingsDraft.dirty) return true

  state = 'saving'
  try {
    await saveAppConfig({ imageRoot: draftRoot.trim() })
    draftRoot = appConfig.imageRoot
    state = 'saved'
    return true
  } catch {
    state = 'error'
    return false
  }
}
