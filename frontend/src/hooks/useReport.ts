import { useEffect, useState } from 'react'
import type { ApiResponse } from '@/types'

// 切换日期或人员时取消上一次读取，避免旧结果覆盖新条件。
export function useReport<T>(load: (signal: AbortSignal) => Promise<ApiResponse<T>>, enabled: boolean) {
  const [refresh, setRefresh] = useState(0)
  const [data, setData] = useState<T>()
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState('')

  useEffect(() => {
    setData(undefined)
    setError('')
    setLoading(enabled)
    if (!enabled) return
    const controller = new AbortController()
    load(controller.signal)
      .then(result => {
        if (result.data == null) throw new Error('没有收到查询结果，请重新加载')
        if (!controller.signal.aborted) setData(result.data)
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '查询失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [load, enabled, refresh])

  return { data, loading, error, reload: () => setRefresh(n => n + 1) }
}
