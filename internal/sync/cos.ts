import { createHash, createHmac } from 'node:crypto'
import type { CosSyncConfig, SyncErrorCode } from '@ipc/contract'
import { describeError } from '../logging/logger'

/**
 * 腾讯云 COS 的 S3 兼容客户端。
 *
 * 这里只实现同步真正需要的三个动作：列举、上传、删除，签名按 AWS SigV4
 * 走 —— COS 的 S3 接口用的就是这一套，Remotely Save 也是这么接进去的。
 * 之所以不引第三方 SDK：整个客户端不到两百行，而多一个依赖就多一份
 * 打包体积和升级负担，何况我们只需要一个 PUT 和一个 GET。
 */

const ALGORITHM = 'AWS4-HMAC-SHA256'
const SERVICE = 's3'
const LIST_PAGE_SIZE = 1000

/** 请求失败时抛出它，调用方据此区分「密钥不对」和「网络不通」。 */
export class CosError extends Error {
  readonly code: SyncErrorCode

  constructor(code: SyncErrorCode, message: string) {
    super(message)
    this.name = 'CosError'
    this.code = code
  }
}

/** 列举出来的一条远端对象。lastModified 是服务端写入时间（毫秒）。 */
export interface RemoteObject {
  readonly key: string
  readonly size: number
  readonly lastModified: number
}

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex')
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest()
}

/** RFC3986 编码：aws 的规范要求比 encodeURIComponent 多转义这四个符号。 */
function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  )
}

/** 对象键按路径段逐段编码：斜杠是层级分隔符，不能一起编码掉。 */
function encodeKeyPath(key: string): string {
  return key.split('/').map(encodeRfc3986).join('/')
}

function formatAmzDate(now: Date): { stamp: string; date: string } {
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  return { stamp, date: stamp.slice(0, 8) }
}

/** 允许直接传一个已经填好的配置，也可以在构造时确定。 */
export class CosClient {
  private readonly config: CosSyncConfig
  private readonly scheme: string
  private readonly host: string
  private readonly basePath: string

  constructor(config: CosSyncConfig) {
    this.config = config

    // 自建的 S3 兼容服务常常只有 http，地址里带协议就按它走；不带一律 https
    const raw = config.endpoint.trim().replace(/\/+$/, '')
    const scheme = /^https?:\/\//i.exec(raw)
    this.scheme = scheme ? scheme[0].slice(0, -3).toLowerCase() : 'https'
    const endpoint = raw.replace(/^https?:\/\//i, '')

    // path-style：桶名进路径；virtual-host：桶名进子域，COS 默认后者
    this.host = config.forcePathStyle ? endpoint : `${config.bucket}.${endpoint}`
    this.basePath = config.forcePathStyle ? `/${config.bucket}` : ''
  }

  /** 生成带签名的请求头。payloadHash 为实际内容的 sha256，空体用空串。 */
  private sign(
    method: string,
    path: string,
    canonicalQuery: string,
    extra: Record<string, string>,
    payloadHash: string,
    now: Date
  ): Record<string, string> {
    const { stamp, date } = formatAmzDate(now)
    const headers: Record<string, string> = {
      host: this.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': stamp,
      ...extra
    }

    const names = Object.keys(headers).sort()
    const canonicalHeaders = names.map((name) => `${name}:${headers[name]?.trim()}\n`).join('')
    const signedHeaders = names.join(';')

    const canonicalRequest = [
      method,
      path,
      canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      payloadHash
    ].join('\n')

    const scope = `${date}/${this.config.region}/${SERVICE}/aws4_request`
    const stringToSign = [ALGORITHM, stamp, scope, sha256Hex(canonicalRequest)].join('\n')

    const signingKey = hmac(
      hmac(hmac(hmac(`AWS4${this.config.secretAccessKey}`, date), this.config.region), SERVICE),
      'aws4_request'
    )
    const signature = createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex')

    return {
      ...headers,
      authorization: `${ALGORITHM} Credential=${this.config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
    }
  }

  /** 发出一次签名请求，非 2xx 一律转成 CosError，网络异常也归到这里。 */
  private async send(
    method: string,
    key: string,
    query: Record<string, string>,
    body: Buffer | null,
    extra: Record<string, string>
  ): Promise<string> {
    const path = `${this.basePath}/${encodeKeyPath(key)}`
    // 签名用的查询串与真正发出去的必须是同一份，空格的编码方式都不能差
    const canonicalQuery = canonicalQueryString(query)
    const payloadHash = sha256Hex(body ?? '')
    const headers = this.sign(method, path, canonicalQuery, extra, payloadHash, new Date())
    const url = `${this.scheme}://${this.host}${path}${canonicalQuery ? `?${canonicalQuery}` : ''}`

    let response: Response
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body ?? undefined,
        signal: AbortSignal.timeout(body ? 120_000 : 30_000)
      })
    } catch (error) {
      throw new CosError('network', `请求 COS 失败：${describeError(error)}`)
    }

    const text = await response.text()
    if (response.ok) return text

    // 403 基本都是密钥或桶名不对，单独分出来，省得用户去猜网络问题
    const code: SyncErrorCode =
      response.status === 403 || response.status === 401
        ? 'auth'
        : response.status >= 500
          ? 'network'
          : 'failed'
    throw new CosError(code, `COS 返回 ${response.status}：${text.slice(0, 240) || response.statusText}`)
  }

  /** 列举前缀下的全部对象，自动翻页。 */
  async list(prefix: string): Promise<RemoteObject[]> {
    const objects: RemoteObject[] = []
    let token = ''

    for (;;) {
      const query: Record<string, string> = {
        'list-type': '2',
        'max-keys': String(LIST_PAGE_SIZE),
        prefix
      }
      if (token) query['continuation-token'] = token

      const xml = await this.send('GET', '', query, null, {})
      objects.push(...parseContents(xml))

      const truncated = /<IsTruncated>\s*true\s*<\/IsTruncated>/.test(xml)
      const next = tagText(xml, 'NextContinuationToken')
      if (!truncated || !next) break
      token = next
    }

    return objects
  }

  /** 上传一个对象；contentType 交给 COS 原样保存，浏览器里打开才是图不是附件。 */
  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.send('PUT', key, {}, body, { 'content-type': contentType })
  }

  /** 写入零字节的目录占位对象，键必须以斜杠结尾。 */
  async putFolder(key: string): Promise<void> {
    await this.send('PUT', key.endsWith('/') ? key : `${key}/`, {}, Buffer.alloc(0), {
      'content-type': 'application/x-directory'
    })
  }

  async remove(key: string): Promise<void> {
    await this.send('DELETE', key, {}, null, {})
  }
}

/** 规范查询串：键与值都按 RFC3986 编码，先按键再按值排序。 */
function canonicalQueryString(query: Record<string, string>): string {
  return Object.entries(query)
    .map(([key, value]) => [encodeRfc3986(key), encodeRfc3986(value)] as const)
    .sort((left, right) =>
      left[0] === right[0] ? left[1].localeCompare(right[1]) : left[0].localeCompare(right[0])
    )
    .map(([key, value]) => `${key}=${value}`)
    .join('&')
}

/** 取第一个同名标签的文本，找不到返回空串。 */
function tagText(xml: string, tag: string): string {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(xml)
  return match ? decodeXml(match[1] ?? '') : ''
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
}

/**
 * 解析 ListObjectsV2 的 Contents 段。
 *
 * 不引 XML 解析器：响应结构固定，两个正则就够；键里可能出现的 & < >
 * 会被服务端转义，解码后才是真实的文件名。
 */
function parseContents(xml: string): RemoteObject[] {
  const objects: RemoteObject[] = []

  for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const block = match[1] ?? ''
    const key = tagText(block, 'Key')
    if (!key) continue

    const size = Number(tagText(block, 'Size'))
    const modified = Date.parse(tagText(block, 'LastModified'))

    objects.push({
      key,
      size: Number.isFinite(size) ? size : 0,
      lastModified: Number.isFinite(modified) ? modified : 0
    })
  }

  return objects
}
