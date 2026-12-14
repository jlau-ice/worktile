import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Checkbox, Chip, FormControlLabel, InputAdornment, MenuItem,
  Stack, TextField, Typography, useMediaQuery,
} from '@mui/material'
import { Refresh, Search } from '@mui/icons-material'
import { Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { getActiveEmployees } from '@/api/user'
import { EmployeeLink } from '@/components/EmployeeLink'
import type { ActiveEmployee } from '@/types'

const byName = new Intl.Collator('zh-CN', { numeric: true })
const date = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai' })

function historyDate(timestamp?: number) {
  return timestamp && timestamp > 0
    ? <Chip size="small" color="warning" variant="outlined" label={date.format(timestamp * 1000)} />
    : '—'
}

const columns: ColumnsType<ActiveEmployee> = [
  {
    title: '姓名', dataIndex: 'display_name',
    render: (_, person) => <EmployeeLink person={person} />,
    sorter: (a, b) => byName.compare(a.display_name, b.display_name),
  },
  {
    title: '一级部门', key: 'department',
    render: (_, person) => person.department_path[0],
  },
  {
    title: '下属部门或小组', key: 'group',
    render: (_, person) => person.department_path.slice(1).join(' / ') || '直属',
  },
  {
    title: '岗位', dataIndex: 'job_name',
    render: (job) => job || '未填写',
  },
  {
    title: '历史禁用日期', dataIndex: 'disabled_at', width: 150,
    render: historyDate,
    sorter: (a, b) => (a.disabled_at || 0) - (b.disabled_at || 0),
  },
]

const compactColumns: ColumnsType<ActiveEmployee> = [
  {
    title: '人员及部门', key: 'employee',
    render: (_, person) => (
      <Stack spacing={0.5} alignItems="flex-start">
        <EmployeeLink person={person} />
        <Typography variant="body2" color="text.secondary">
          {person.department_path.join(' / ')}　{person.job_name || '岗位未填写'}
        </Typography>
        {(person.disabled_at || 0) > 0 && <Box>历史禁用日期 {historyDate(person.disabled_at)}</Box>}
      </Stack>
    ),
  },
]

export function ActiveEmployeesPage() {
  const compact = useMediaQuery('(max-width: 999px)')
  const [employees, setEmployees] = useState<ActiveEmployee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [historyOnly, setHistoryOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    getActiveEmployees(controller.signal)
      .then(({ data }) => {
        if (controller.signal.aborted) return
        if (!Array.isArray(data)) throw new Error('未能获取在职人员名单')
        setEmployees([...data].sort((a, b) =>
          byName.compare(a.department_path.join('/'), b.department_path.join('/')) ||
          byName.compare(a.display_name, b.display_name)
        ))
        setDepartment((current) => data.some(p => p.department_path[0] === current) ? current : '')
        setPage(1)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setEmployees([])
        setError(err instanceof Error ? err.message : '查询在职人员失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [revision])

  const departments = new Map<string, number>()
  for (const person of employees) {
    const name = person.department_path[0]
    departments.set(name, (departments.get(name) || 0) + 1)
  }
  const term = search.trim().toLowerCase()
  const matched = employees.filter(person =>
    (!department || person.department_path[0] === department) &&
    (!term || [person.display_name, ...person.department_path, person.job_name]
      .some(value => value.toLowerCase().includes(term)))
  )
  const history = matched.filter(person => (person.disabled_at || 0) > 0)
  const rows = historyOnly ? history : matched
  const countLabel = rows.length === employees.length
    ? `${employees.length} 人`
    : `${rows.length} / ${employees.length} 人`

  function resetFilters() {
    setSearch('')
    setDepartment('')
    setHistoryOnly(false)
    setPage(1)
  }

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1.5} mb={1}>
        <Typography variant="h5" component="h1">在职人员</Typography>
        {!error && !loading && (
          <Chip color="primary" size="small" aria-live="polite" label={countLabel} />
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant="outlined" size="small" startIcon={<Refresh />} disabled={loading}
          onClick={() => setRevision(n => n + 1)}
        >
          刷新
        </Button>
      </Stack>
      <Typography variant="body2" color="text.secondary" mb={3}>
        仅统计 Worktile 中在职、未删除且归属有效部门的人员。历史禁用日期不影响当前在职状态。
      </Typography>

      {error ? (
        <Alert severity="error" action={<Button color="inherit" onClick={() => setRevision(n => n + 1)}>重试</Button>}>
          {error}
        </Alert>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
            <TextField
              size="small" type="search" label="姓名、部门或岗位" value={search}
              sx={{ flex: '1 1 240px', maxWidth: compact ? '100%' : 360 }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search /></InputAdornment> } }}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
            <TextField
              select size="small" label="一级部门" value={department}
              sx={{ width: compact ? '100%' : 260 }}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              onChange={(event) => {
                setDepartment(event.target.value)
                setPage(1)
              }}
            >
              <MenuItem value="">全部部门（{departments.size}）</MenuItem>
              {Array.from(departments, ([name, count]) => (
                <MenuItem key={name} value={name}>{name}（{count} 人）</MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              sx={{ mr: 0 }}
              control={
                <Checkbox
                  size="small" checked={historyOnly}
                  onChange={(event) => {
                    setHistoryOnly(event.target.checked)
                    setPage(1)
                  }}
                />
              }
              label={<Typography variant="body2">有历史禁用记录（{history.length}）</Typography>}
            />
            <Button onClick={resetFilters} disabled={!search && !department && !historyOnly}>重置</Button>
          </Box>
          <Table<ActiveEmployee>
            rowKey="id" size="middle" bordered
            sticky={{ offsetHeader: 64 }}
            columns={compact ? compactColumns : columns}
            dataSource={rows} loading={loading}
            locale={{ emptyText: loading ? '正在加载' : employees.length ? '没有符合条件的人员' : '暂无在职人员' }}
            pagination={{
              current: page, pageSize, simple: compact, showSizeChanger: !compact,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: total => '共 ' + total + ' 人',
            }}
            onChange={({ current = 1, pageSize: size = 20 }) => {
              setPage(size === pageSize ? current : 1)
              setPageSize(size)
            }}
          />
        </>
      )}
    </Box>
  )
}
