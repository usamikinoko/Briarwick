/** 十一种标签的配色：底色浅、边框与文字同色系，保证在亮色背景上仍能扫读。 */
const TONES: Record<string, string> = {
  新增: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  优化: 'border-sky-200 bg-sky-50 text-sky-700',
  修复: 'border-rose-200 bg-rose-50 text-rose-700',
  重构: 'border-violet-200 bg-violet-50 text-violet-700',
  样式: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
  性能: 'border-teal-200 bg-teal-50 text-teal-700',
  构建: 'border-slate-200 bg-slate-100 text-slate-600',
  配置: 'border-amber-200 bg-amber-50 text-amber-700',
  依赖: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  安全: 'border-red-200 bg-red-50 text-red-700',
  文档: 'border-stone-200 bg-stone-100 text-stone-600'
}

const FALLBACK_TONE = 'border-line bg-muted text-muted-foreground'

/** 未知标签走中性色，新标签忘了配色也不会看不见。 */
export function tagTone(tag: string): string {
  return TONES[tag] ?? FALLBACK_TONE
}
