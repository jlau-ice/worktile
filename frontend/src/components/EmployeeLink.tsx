import { useCallback, useRef, useState } from 'react'
import { Alert, Box, Button, Chip, Link, Stack, Typography } from '@mui/material'
import { Drawer, Empty, Pagination, Spin } from 'antd'
import { getEmployeeHours } from '@/api/workload'
import { useReport } from '@/hooks/useReport'
import type { ActiveEmployee, WorkPeriod } from '@/types'
import { formatHours, periodError, preset } from '@/utils/workPeriod'
import { PeriodPicker } from './PeriodPicker'

type EmployeeProps = { person: ActiveEmployee; period?: WorkPeriod }
const dayLabel = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai' })

export function EmployeeLink({ person, period }: EmployeeProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Link
        component="button" type="button" underline="hover" fontWeight={600}
        sx={{ textAlign: 'left', verticalAlign: 'baseline' }}
        onClick={() => setOpen(true)}
      >
        {person.display_name || '未命名成员'}
      </Link>
      <Drawer
        open={open} onClose={() => setOpen(false)}
        title="人员详情" width="min(720px, 100vw)" zIndex={1300}
      >
        {open && <EmployeeDetail person={person} period={period} />}
      </Drawer>
    </>
  )
}

function EmployeeDetail({ person, period }: EmployeeProps) {
  const top = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState(() => period ?? preset('近7天'))
  const [page, setPage] = useState(1)
  const load = useCallback((signal: AbortSignal) =>
    getEmployeeHours(person.id, range, page, signal), [person.id, range, page])
  const { data, loading, error, reload } = useReport(load, !periodError(range))

  return (
    <Stack spacing={2.5} ref={top} tabIndex={-1} sx={{ outline: 'none' }}>
      <Box>
        <Stack direction="row" gap={1.5} alignItems="center" flexWrap="wrap">
          <Typography variant="h6">{person.display_name}</Typography>
          <Chip label={person.job_name || '岗位未填写'} size="small" />
        </Stack>
        <Typography variant="body2" color="text.secondary" mt={0.5}>
          {person.department_path.join(' / ')}
        </Typography>
        {(person.disabled_at || 0) > 0 && (
          <Typography variant="body2" color="warning.dark" mt={0.5}>
            当前在职，历史禁用日期 {dayLabel.format(Number(person.disabled_at) * 1000)}
          </Typography>
        )}
      </Box>
      <PeriodPicker mode="employee" value={range} onChange={value => {
        setRange(value)
        setPage(1)
      }} />
      {loading && <Spin />}
      {error && (
        <Alert severity="error" action={<Button onClick={reload}>重试</Button>}>{error}</Alert>
      )}
      {data && (
        <>
          <Box sx={{ borderRadius: 1, bgcolor: '#f1f6fc', px: 2, py: 1.5 }}>
            <Typography fontWeight={600}>
              {formatHours(data.hours)} 小时　{data.entries} 条工时　{data.projects} 个项目
            </Typography>
            <Typography variant="caption" color="text.secondary">
              按北京时间的工作日期统计，优先归属填报人，缺失时归属创建人。
            </Typography>
          </Box>
          {data.entries === 0 && <Empty description="所选日期内没有工时记录" />}
          {data.items.map(item => (
            <Box key={item.id} sx={{ pb: 2, borderBottom: 1, borderColor: 'divider', overflowWrap: 'anywhere' }}>
              <Stack direction="row" justifyContent="space-between" spacing={1}>
                <Typography variant="body2" color="text.secondary">
                  {dayLabel.format(item.reported_at * 1000)}
                </Typography>
                <Typography variant="body2" color="primary" fontWeight={600}>
                  {formatHours(item.duration)} 小时
                </Typography>
              </Stack>
              <Typography fontWeight={500} mt={0.5}>
                {item.project_name || '未关联项目'}{item.task_title && ' / ' + item.task_title}
              </Typography>
              <Typography variant="body2" mt={0.5} sx={{ whiteSpace: 'pre-wrap' }}>
                {item.description || '无工作描述'}
              </Typography>
            </Box>
          ))}
          <Pagination
            current={page} total={data.entries} pageSize={data.page_size}
            showSizeChanger={false} hideOnSinglePage responsive
            onChange={next => {
              top.current?.focus()
              top.current?.scrollIntoView({ block: 'start' })
              setPage(next)
            }}
          />
        </>
      )}
    </Stack>
  )
}
