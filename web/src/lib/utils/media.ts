/**
 * 图像资源地址。
 *
 * 走主进程注册的 briar 协议：渲染层只拿到一个普通 URL，真正的读盘与
 * 缩略图生成都在主进程完成。v 取修改时间，图换了地址就换，不必清缓存。
 */
export function mediaUrl(path: string, width: number, version?: number): string {
  const search = new URLSearchParams({ src: path, w: String(Math.round(width)) })
  if (version) search.set('v', String(Math.round(version)))
  return `briar://media/?${search.toString()}`
}
