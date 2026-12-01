const BYTES_PER_MEGABYTE = 1024 * 1024

/** 把字节数折算成保留一位小数的 MB 数值文本，异常值统一回落到 0.0。 */
export function formatMegabytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0'
  return (bytes / BYTES_PER_MEGABYTE).toFixed(1)
}

const UNITS = ['B', 'KB', 'MB', 'GB'] as const

/** 文件大小的紧凑写法：一格宽度内说清楚量级，用于图像卡片角标。 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'

  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit += 1
  }

  return `${value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value)} ${UNITS[unit]}`
}
