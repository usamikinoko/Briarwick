import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Document, parse, parseDocument } from 'yaml'
import type { AppConfig, AppConfigPatch } from '@ipc/contract'
import { appLog, describeError } from '../logging/logger'
import { appRootDir } from '../paths/root'

const CONFIG_FILE = 'config.yaml'
const EXAMPLE_FILE = 'config.example.yaml'

/** 内置默认值：配置文件缺失或字段异常时按这一份兜底。 */
export const DEFAULT_CONFIG: AppConfig = {
  name: 'Briarwick',
  version: '0.0.1',
  window: { maximize: true },
  image: { rootDir: '' }
}

/** 进程内缓存：配置只在改动时重读，避免每次请求都碰磁盘。 */
let cached: AppConfig | null = null

function configPath(): string {
  return join(appRootDir(), CONFIG_FILE)
}

function asText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

/** 只接受布尔值，写成 "true" 或 1 都不生效，避免隐式转换带来的意外。 */
function asFlag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

/** 目录路径统一去掉尾部斜杠：后续比较与拼接都依赖这个规范形式。 */
export function normalizeDirectory(value: unknown): string {
  if (typeof value !== 'string') return ''

  const trimmed = value.trim()
  if (!trimmed) return ''

  const stripped = trimmed.replace(/[\\/]+$/, '')
  // 盘符根目录去掉反斜杠会变成 "E:"，语义完全不同，原样保留
  return /^[a-zA-Z]:$/.test(stripped) ? `${stripped}\\` : stripped
}

function normalize(raw: unknown): AppConfig {
  const source = (raw ?? {}) as Record<string, unknown>
  const window = (source.window ?? {}) as Record<string, unknown>
  const image = (source.image ?? {}) as Record<string, unknown>

  return {
    name: asText(source.name, DEFAULT_CONFIG.name),
    version: asText(source.version, DEFAULT_CONFIG.version),
    window: { maximize: asFlag(window.maximize, DEFAULT_CONFIG.window.maximize) },
    image: { rootDir: normalizeDirectory(image.rootDir) }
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
  if (cached) return cached

  const path = configPath()

  if (!existsSync(path)) {
    seedFromExample(path)
    if (!existsSync(path)) {
      cached = DEFAULT_CONFIG
      return cached
    }
  }

  try {
    cached = normalize(parse(readFileSync(path, 'utf8')))
  } catch (error) {
    appLog.warn('config', `${CONFIG_FILE} 解析失败，改用默认配置：${describeError(error)}`)
    cached = DEFAULT_CONFIG
  }

  return cached
}

/**
 * 把设置页的改动写回 config.yaml。
 *
 * 用 yaml 的文档模型而不是重新序列化整个对象：注释与字段顺序都是
 * 用户手写上去的，覆盖掉等于把配置文件降级成机器产物。
 */
export function saveAppConfig(patch: AppConfigPatch): AppConfig {
  const path = configPath()
  let document: Document

  try {
    document = existsSync(path)
      ? parseDocument(readFileSync(path, 'utf8'), { keepSourceTokens: true })
      : new Document({})
  } catch (error) {
    appLog.warn('config', `写入前读取失败，改为重建配置：${describeError(error)}`)
    document = new Document({})
  }

  if (document.errors.length > 0) {
    // 原文件本身就是坏的，逐字段改只会把错误写回去，直接以当前生效值重建
    appLog.warn('config', '配置文件存在语法错误，写回时以当前生效值重建')
    document = new Document(loadAppConfig())
  }

  if (patch.imageRoot !== undefined) {
    document.setIn(['image', 'rootDir'], normalizeDirectory(patch.imageRoot))
  }

  try {
    writeFileSync(path, document.toString(), 'utf8')
  } catch (error) {
    appLog.error('config', `配置写回失败：${describeError(error)}`)
    throw error
  }

  cached = normalize(document.toJS())
  appLog.info('config', `配置已更新，图像资源目录 ${cached.image.rootDir || '（未设置）'}`)
  return cached
}

/** 图像资源根目录，图库所有路径校验都以它为边界。 */
export function imageRootDir(): string {
  return loadAppConfig().image.rootDir
}
