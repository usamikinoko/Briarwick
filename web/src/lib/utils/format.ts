const BYTES_PER_MEGABYTE = 1024 * 1024

/** 把字节数折算成保留一位小数的 MB 数值文本，异常值统一回落到 0.0。 */
export function formatMegabytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0'
  return (bytes / BYTES_PER_MEGABYTE).toFixed(1)
}
