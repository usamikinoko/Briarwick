import { existsSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { imageRootDir } from '../config/config'

/** 路径校验的结果：通过时给出规范化的绝对路径，失败时给出可回传的原因。 */
export type PathGuard =
  | { readonly ok: true; readonly root: string; readonly target: string }
  | { readonly ok: false; readonly code: 'no-root' | 'missing-root' | 'outside-root' }

/**
 * 把渲染层传来的路径收敛到图像资源根目录之内。
 *
 * 渲染层的路径一律当作不可信输入：即使界面只会传自己扫描出来的路径，
 * 通道仍然可以被任意调用，越界的读与写必须在这里挡掉。
 */
export function guardPath(requested: string | undefined): PathGuard {
  const root = imageRootDir()
  if (!root) return { ok: false, code: 'no-root' }
  if (!existsSync(root)) return { ok: false, code: 'missing-root' }

  const normalizedRoot = resolve(root)
  const target = requested && requested.trim() ? resolve(requested) : normalizedRoot
  const within = (path: string): string => path.replace(/[\\/]+$/, '').toLowerCase()

  const loweredRoot = within(normalizedRoot)
  const loweredTarget = within(target)
  const inside = loweredTarget === loweredRoot || loweredTarget.startsWith(`${loweredRoot}${sep}`)

  if (!inside) return { ok: false, code: 'outside-root' }
  if (!existsSync(target) || !statSync(target).isDirectory()) return { ok: false, code: 'missing-root' }

  return { ok: true, root: normalizedRoot, target }
}

/** 图像文件的边界校验：必须在根目录内、存在且是文件。 */
export function guardImagePath(requested: string): string | null {
  const root = imageRootDir()
  if (!root) return null

  const normalizedRoot = resolve(root)
  const target = resolve(requested)
  const loweredRoot = normalizedRoot.replace(/[\\/]+$/, '').toLowerCase()
  const loweredTarget = target.replace(/[\\/]+$/, '').toLowerCase()

  if (!loweredTarget.startsWith(`${loweredRoot}${sep}`)) return null
  if (!existsSync(target) || !statSync(target).isFile()) return null

  return target
}
