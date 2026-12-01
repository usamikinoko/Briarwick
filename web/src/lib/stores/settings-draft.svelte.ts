import type { CosSyncConfig } from '@ipc/contract'
import { bridge } from '$lib/bridge'
import { appConfig, saveAppConfig } from '$lib/stores/app-config.svelte'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** 比较时忽略尾部斜杠：用户手输 `E:\a\` 与 `E:\a` 是同一个目录。 */
function normalize(path: string): string {
  return path.trim().replace(/[\\/]+$/, '').toLowerCase()
}

/**
 * 同步参数的指纹。
 *
 * 逐字段比而不是比对象引用：从配置里拿到的是一份新对象，引用永远不等，
 * 那样一进设置页「确认」就是亮的。字符串一律去空白，免得多敲一个空格
 * 就提示「有改动」。
 */
function signature(sync: CosSyncConfig): string {
  return JSON.stringify(
    Object.entries(sync)
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
      .sort((left, right) => String(left[0]).localeCompare(String(right[0])))
  )
}

let draftRoot = $state('')
let draftMaxUpload = $state(2 * 1024 * 1024)
let draftSync = $state<CosSyncConfig>({ ...appConfig.sync })
let state = $state<SaveState>('idle')

export const settingsDraft = {
  get imageRoot(): string {
    return draftRoot
  },
  get maxUploadBytes(): number {
    return draftMaxUpload
  },
  get sync(): CosSyncConfig {
    return draftSync
  },
  /** 有改动才让「确认」可用，避免一次无意义的写盘。 */
  get dirty(): boolean {
    return (
      normalize(draftRoot) !== normalize(appConfig.imageRoot) ||
      draftMaxUpload !== appConfig.maxUploadBytes ||
      signature(draftSync) !== signature(appConfig.sync)
    )
  },
  get state(): SaveState {
    return state
  }
}

/** 进入设置页时用生效值铺一遍草稿。 */
export function resetDraft(): void {
  draftRoot = appConfig.imageRoot
  draftMaxUpload = appConfig.maxUploadBytes
  draftSync = { ...appConfig.sync }
  state = 'idle'
}

export function setImageRoot(path: string): void {
  draftRoot = path
  state = 'idle'
}

/** 体积上限按 MB 输入，草稿里存字节。 */
export function setMaxUploadMb(raw: string): void {
  const value = Number(raw)
  draftMaxUpload = Number.isFinite(value) && value > 0 ? Math.round(value * 1024 * 1024) : 2 * 1024 * 1024
  state = 'idle'
}

/** 改一个同步参数；键名由调用处约束，写错键编译期就会发现。 */
export function setSyncField<K extends keyof CosSyncConfig>(key: K, value: CosSyncConfig[K]): void {
  draftSync = { ...draftSync, [key]: value }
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
    const trimmed = Object.fromEntries(
      Object.entries(draftSync).map(([key, value]) => [
        key,
        typeof value === 'string' ? value.trim() : value
      ])
    ) as CosSyncConfig

    await saveAppConfig({ imageRoot: draftRoot.trim(), maxUploadBytes: draftMaxUpload, sync: trimmed })
    resetDraft()
    state = 'saved'
    return true
  } catch {
    state = 'error'
    return false
  }
}
