import type { ChangelogDay } from '@ipc/contract'
import { bridge } from '$lib/bridge'

export type ChangelogStatus = 'idle' | 'loading' | 'ready' | 'error'

let days = $state<readonly ChangelogDay[]>([])
let status = $state<ChangelogStatus>('idle')

/** 开发日志，按天倒序，来自根目录 update.yaml。 */
export const changelog = {
  get days(): readonly ChangelogDay[] {
    return days
  },
  get status(): ChangelogStatus {
    return status
  },
  get total(): number {
    return days.reduce((count, day) => count + day.items.length, 0)
  }
}

/** 读取开发日志；重复调用时以最后一次结果为准，避免切页时堆叠请求。 */
export async function loadChangelog(): Promise<void> {
  if (status === 'loading') return

  status = 'loading'
  try {
    days = await bridge.app.getChangelog()
    status = 'ready'
  } catch {
    status = 'error'
  }
}
