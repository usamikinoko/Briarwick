import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import type { AppConfig } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { appRootDir } from '../paths/root'

const CONFIG_FILE = 'config.yaml'
const EXAMPLE_FILE = 'config.example.yaml'

/** 内置默认值：配置文件缺失或字段异常时按这一份兜底。 */
export const DEFAULT_CONFIG: AppConfig = {
  name: 'Briarwick',
  version: '0.0.1',
  window: { maximize: true }
}

function asText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

/** 只接受布尔值，写成 "true" 或 1 都不生效，避免隐式转换带来的意外。 */
function asFlag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function normalize(raw: unknown): AppConfig {
  const source = (raw ?? {}) as Record<string, unknown>
  const window = (source.window ?? {}) as Record<string, unknown>

  return {
    name: asText(source.name, DEFAULT_CONFIG.name),
    version: asText(source.version, DEFAULT_CONFIG.version),
    window: { maximize: asFlag(window.maximize, DEFAULT_CONFIG.window.maximize) }
  }
}

/** 首次运行时用示例文件播种，用户打开就是一份带注释的可用配置。 */
function seedFromExample(target: string): void {
  const example = join(appRootDir(), EXAMPLE_FILE)
  if (!existsSync(example)) return

  try {
    copyFileSync(example, target)
    appLog.info('config', `已从 ${EXAMPLE_FILE} 生成 ${CONFIG_FILE}`)
  } catch {
    // 安装目录可能只读，播种失败不影响使用，继续走默认值
    appLog.warn('config', `${CONFIG_FILE} 缺失且无法生成，改用内置默认值`)
  }
}

/**
 * 读取启动配置。
 *
 * 任何异常都退回默认值并留一条告警：配置错误不该阻止应用启动，
 * 否则用户改错一个缩进就打不开界面，也就无从修正。
 */
export function loadAppConfig(): AppConfig {
  const path = join(appRootDir(), CONFIG_FILE)

  if (!existsSync(path)) {
    seedFromExample(path)
    if (!existsSync(path)) return DEFAULT_CONFIG
  }

  try {
    return normalize(parse(readFileSync(path, 'utf8')))
  } catch (error) {
    appLog.warn('config', `${CONFIG_FILE} 解析失败，改用默认配置：${describeError(error)}`)
    return DEFAULT_CONFIG
  }
}
