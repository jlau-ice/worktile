import { useCallback, useMemo, useState } from 'react'
import {
  Alert, Box, Button, Checkbox, FormControlLabel, Paper, Stack, TextField, Typography,
} from '@mui/material'
import { Refresh } from '@mui/icons-material'
import { Segmented, Spin } from 'antd'
import { getActiveEmployees } from '@/api/user'
import { getDepartmentHours } from '@/api/workload'
import { DepartmentBreakdown, DepartmentTotals, DepartmentTree, MemberTable } from '@/components/DepartmentViews'
import { PeriodPicker } from '@/components/PeriodPicker'
import { useReport } from '@/hooks/useReport'
import { buildDepartments } from '@/utils/departments'
import { periodError, preset } from '@/utils/workPeriod'

const titles = { directory: '部门架构', hours: '部门工时', missing: '未填工时' }
type Mode = keyof typeof titles
type View = '部门汇总' | '人员明细' | '仅看未填'

export function DepartmentPage({ mode }: { mode: Mode }) {
  const directory = mode === 'directory'
  const missing = mode === 'missing'
  const [period, setPeriod] = useState(() => preset(mode === 'hours' ? '本周' : '今天'))
  const [selected, setSelected] = useState('')
  const [direct, setDirect] = useState(false)
  const [search, setSearch] = useState('')
  const [view, setView] = useState<View>('部门汇总')

  const load = useCallback(async (signal: AbortSignal) => {
    if (!directory) return getDepartmentHours(period, signal)
    const result = await getActiveEmployees(signal)
    return {
      ...result,
      data: result.data?.map(person => ({ ...person, entries: 0, hours: 0 })),
    }
  }, [directory, period])
  const { data, loading, error, reload } = useReport(load, directory || !periodError(period))
  const { root, index } = useMemo(() => buildDepartments(data ?? []), [data])
  const unit = index.get(selected) ?? root
  const hasChildren = unit.children.length > 0
  const directOnly = unit !== root && hasChildren && direct
  const members = directOnly ? unit.direct : unit.members
  const canGroup = mode === 'hours' && hasChildren && !directOnly
  const showGroups = canGroup && view === '部门汇总'
  const onlyMissing = missing || (mode === 'hours' && view === '仅看未填')
  const query = search.trim().toLowerCase()
  const rows = members.filter(person =>
    (!onlyMissing || person.entries === 0) &&
    (!query || [person.display_name, person.job_name, ...person.department_path]
      .some(s => s.toLowerCase().includes(query)))
  )

  function selectDepartment(key: string, directOnly = false) {
    setSelected(key)
    setDirect(directOnly)
    setSearch('')
    setView(directOnly ? '人员明细' : '部门汇总')
  }

  function changeView(next: View) {
    setView(next)
    setSearch('')
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h1">{titles[mode]}</Typography>
        <Button variant="outlined" size="small" startIcon={<Refresh />} onClick={reload} disabled={loading}>
          刷新
        </Button>
      </Stack>
      {!directory && <PeriodPicker mode={mode} value={period} onChange={setPeriod} />}
      <Typography variant="body2" color="text.secondary">
        {directory
          ? '按当前在职名单统计，人数包含下属小组。点击姓名可查看个人工时和项目。'
          : '按当前可查看的在职人员和北京时间的工作日期统计。未填指所选日期内没有工时记录，不代表缺勤。'}
      </Typography>
      {loading && <Box textAlign="center" py={5}><Spin /></Box>}
      {error && <Alert severity="error" action={<Button onClick={reload}>重试</Button>}>{error}</Alert>}
      {data && (
        <Box sx={{
          display: 'grid', gap: 2, alignItems: 'start', gridTemplateColumns: 'minmax(0, 1fr)',
          '@media (min-width: 1121px)': { gridTemplateColumns: '262px minmax(0, 1fr)' },
        }}>
          <DepartmentTree root={root} selected={unit.key} onSelect={selectDepartment} />
          <Paper variant="outlined" sx={{ minWidth: 0, p: { xs: 1.5, md: 2 } }}>
            <Stack spacing={2}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1}>
                <Typography component="h2" variant="subtitle1" fontWeight={600}>
                  {unit.path.join(' / ') || unit.name}（{members.length} 人）
                </Typography>
                {unit !== root && hasChildren && (
                  <FormControlLabel
                    sx={{ mr: 0 }} label="仅看直属人员"
                    control={<Checkbox
                      size="small" checked={directOnly}
                      onChange={e => selectDepartment(unit.key, e.target.checked)}
                    />}
                  />
                )}
              </Stack>
              {!directory && (
                <DepartmentTotals
                  members={members} onMissing={missing ? undefined : () => changeView('仅看未填')}
                />
              )}
              {mode === 'hours' && (
                <Segmented<View>
                  options={canGroup ? ['部门汇总', '人员明细', '仅看未填'] : ['人员明细', '仅看未填']}
                  value={view === '部门汇总' && !canGroup ? '人员明细' : view}
                  onChange={changeView}
                />
              )}
              {showGroups ? (
                <DepartmentBreakdown unit={unit} onSelect={selectDepartment} />
              ) : (
                <>
                  <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                    <TextField
                      type="search" size="small" label="姓名、部门或岗位"
                      sx={{ maxWidth: 360, flex: '1 1 200px' }} value={search}
                      onChange={event => setSearch(event.target.value)}
                    />
                    <Typography variant="body2" aria-live="polite">
                      {onlyMissing ? '未填' : '匹配'} {rows.length} 人
                    </Typography>
                  </Box>
                  <MemberTable
                    key={JSON.stringify([unit.key, directOnly, view, query])}
                    rows={rows} period={directory ? undefined : period} showHours={mode === 'hours' && !onlyMissing}
                    emptyText={query ? '没有匹配的人员' : onlyMissing && members.length ? '所选人员均有填报记录' : '暂无人员'}
                  />
                </>
              )}
            </Stack>
          </Paper>
        </Box>
      )}
    </Stack>
  )
}
