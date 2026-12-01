import { net, protocol } from 'electron'
import { pathToFileURL } from 'node:url'
import { appLog } from '../logging/logger'
import { guardImagePath } from './paths'
import { ensureThumbnail } from './thumbnails'

/**
 * 图像资源走自定义协议，而不是 file:// 或把 base64 塞进 DOM。
 *
 * 渲染层本身运行在 http:// 上（开发期）或打包后的本地页面里，file:// 子资源
 * 会被同源策略拦下；关掉 webSecurity 是最省事的做法，但等于拆掉整个渲染进程
 * 的隔离。注册一个受控协议，既能给图片一个正常 URL，又能让主进程继续把关。
 */
export const MEDIA_SCHEME = 'briar'

/** 必须在 app ready 之前调用，否则自定义协议拿不到标准 URL 的解析规则。 */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        bypassCSP: false
      }
    }
  ])
}

function notFound(): Response {
  return new Response('not found', { status: 404 })
}

/**
 * 处理 briar://media/?src=<绝对路径>&w=<宽度>。
 *
 * w 缺省时直接回原图，用于将来可能的查看大图；当前界面只请求缩略图。
 */
export function serveMedia(): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    let url: URL
    try {
      url = new URL(request.url)
    } catch {
      return notFound()
    }

    const source = url.searchParams.get('src')
    if (!source) return notFound()

    const file = guardImagePath(source)
    if (!file) return notFound()

    const width = Number(url.searchParams.get('w') ?? 0)
    if (!width) {
      return net.fetch(pathToFileURL(file).toString())
    }

    try {
      const thumbnail = await ensureThumbnail(file, width)
      if (!thumbnail) return notFound()
      return net.fetch(pathToFileURL(thumbnail).toString())
    } catch (error) {
      appLog.warn('media', `缩略图生成失败：${String(error)}`)
      return notFound()
    }
  })
}
