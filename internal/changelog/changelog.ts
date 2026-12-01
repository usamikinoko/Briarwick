import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { ChangelogDay, ChangelogItem } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { appRootDir } from '../paths/root'

const CHANGELOG_FILE = 'update.yaml'

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 逐条清洗：缺 text 的记录没有展示价值，直接丢弃。 */
function readItems(raw: unknown): ChangelogItem[] {
  if (!Array.isArray(raw)) return []

  return raw.flatMap((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>
    const text = asText(item.text)
    if (!text) return []

    return [{ time: asText(item.time), tag: asText(item.tag), text }]
  })
}

/**
 * 读取开发日志。
 *
 * 文件是手写的，容错优先：解析失败返回空列表，由页面提示，
 * 不让一条格式错误把整个渲染层拖下水。
 */
export function loadChangelog(): ChangelogDay[] {
  try {
    const raw = parse(readFileSync(join(appRootDir(), CHANGELOG_FILE), 'utf8'))
    if (!Array.isArray(raw)) return []

    return raw.flatMap((entry) => {
      const day = (entry ?? {}) as Record<string, unknown>
      const date = asText(day.date)
      const items = readItems(day.items)
      return date && items.length > 0 ? [{ date, items }] : []
    })
  } catch (error) {
    appLog.warn('changelog', `${CHANGELOG_FILE} 读取失败：${describeError(error)}`)
    return []
  }
}
