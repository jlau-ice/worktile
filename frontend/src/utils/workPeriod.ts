import type { WorkPeriod } from '@/types'

const day = 86400000
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const today = () => iso(Date.now() + 8 * 3600000)
export const formatHours = (hours: number) => Number(hours.toFixed(2)).toString()

export function preset(name: '今天' | '昨天' | '本周' | '本月' | '近7天' | '近30天'): WorkPeriod {
  const end = today()
  const now = Date.parse(end)
  if (name === '昨天') return { start: iso(now - day), end: iso(now - day) }
  if (name === '本月') return { start: end.slice(0, 8) + '01', end }
  const offset = {
    今天: 0,
    本周: (new Date(now).getUTCDay() + 6) % 7,
    近7天: 6,
    近30天: 29,
  }[name]
  return { start: iso(now - offset * day), end }
}

export function periodError({ start, end }: WorkPeriod) {
  if (!start || !end) return '请选择日期'
  if (end < start) return '结束日期不能早于开始日期'
  if (end > today()) return '请选择今天或之前的日期'
  if (Date.parse(end) - Date.parse(start) > 30 * day) return '单次最多查询 31 天'
  return ''
}
