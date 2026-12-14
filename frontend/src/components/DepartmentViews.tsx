import { Box, Button, Divider, Link, ListItemButton, Paper, Stack, Typography, useMediaQuery } from '@mui/material'
import { Table, Tree, TreeSelect } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { DataNode } from 'antd/es/tree'
import type { EmployeeHours, WorkPeriod } from '@/types'
import { summarize, type Department } from '@/utils/departments'
import { formatHours } from '@/utils/workPeriod'
import { EmployeeLink } from './EmployeeLink'

type SelectUnit = (key: string, direct?: boolean) => void

function treeItem(unit: Department): DataNode {
  return {
    key: unit.key,
    title: `${unit.name}（${unit.members.length}）`,
    children: unit.children.map(treeItem),
  }
}

export function DepartmentTree({ root, selected, onSelect }: {
  root: Department
  selected: string
  onSelect: SelectUnit
}) {
  const compact = useMediaQuery('(max-width: 1120px)')
  const treeData = [treeItem(root)]
  if (compact) {
    return (
      <TreeSelect
        aria-label="选择部门" style={{ width: '100%' }} size="large"
        treeData={treeData} fieldNames={{ value: 'key' }}
        value={selected} onChange={key => onSelect(key)}
        showSearch treeNodeFilterProp="title" treeDefaultExpandAll
      />
    )
  }
  return (
    <Paper variant="outlined" sx={{ position: 'sticky', top: 80, maxHeight: 'calc(100vh - 104px)', overflow: 'auto', p: 1 }}>
      <Typography variant="subtitle2" sx={{ p: 1, mb: 0.5 }}>部门及人数</Typography>
      <Tree
        blockNode defaultExpandAll treeData={treeData} selectedKeys={[selected]}
        onSelect={(_, info) => onSelect(String(info.node.key))}
      />
    </Paper>
  )
}

type StatsRow = ReturnType<typeof summarize> & { key: string; name: string; direct: boolean }

export function DepartmentBreakdown({ unit, onSelect }: { unit: Department; onSelect: SelectUnit }) {
  const compact = useMediaQuery('(max-width: 980px)')
  const rows: StatsRow[] = unit.children.map(child => ({
    key: child.key, name: child.name, direct: false, ...summarize(child.members),
  }))
  if (unit.direct.length) {
    rows.unshift({ key: unit.key, name: '直属人员', direct: true, ...summarize(unit.direct) })
  }
  if (compact) {
    return (
      <Stack divider={<Divider />}>
        {rows.map(row => (
          <ListItemButton
            key={row.key} onClick={() => onSelect(row.key, row.direct)}
            sx={{ display: 'block', px: 0.5, py: 1.5 }}
          >
            <Stack direction="row" justifyContent="space-between" gap={1}>
              <Typography variant="body2" color="primary" fontWeight={600}>{row.name}</Typography>
              <Typography variant="body2" noWrap flexShrink={0}>{formatHours(row.hours)} 小时</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" mt={0.5}>
              共 {row.total} 人　已填 {row.reported} 人　未填 {row.missing} 人
            </Typography>
          </ListItemButton>
        ))}
      </Stack>
    )
  }
  const columns: ColumnsType<StatsRow> = [
    {
      title: '部门或小组', dataIndex: 'name', fixed: 'left', width: 188,
      render: (name, row) => (
        <Link component="button" type="button" underline="hover" textAlign="left"
          onClick={() => onSelect(row.key, row.direct)}>{name}</Link>
      ),
    },
    { title: '人数', dataIndex: 'total', align: 'right', sorter: (a, b) => a.total - b.total },
    { title: '已填人数', dataIndex: 'reported', align: 'right', sorter: (a, b) => a.reported - b.reported },
    { title: '未填人数', dataIndex: 'missing', align: 'right', sorter: (a, b) => a.missing - b.missing },
    {
      title: '工时（小时）', dataIndex: 'hours', align: 'right',
      sorter: (a, b) => a.hours - b.hours, render: formatHours,
    },
  ]
  return <Table size="middle" dataSource={rows} columns={columns} scroll={{ x: 650 }} pagination={false} />
}

interface MemberProps {
  rows: EmployeeHours[]
  period?: WorkPeriod
  showHours: boolean
  emptyText: string
}

export function MemberTable({ rows, period, showHours, emptyText }: MemberProps) {
  const compact = useMediaQuery('(max-width: 899px)')
  const columns: ColumnsType<EmployeeHours> = [
    {
      title: '姓名', key: 'name',
      render: (_, person) => <EmployeeLink person={person} period={period} />,
    },
    { title: '部门及小组', key: 'path', render: (_, person) => person.department_path.join(' / ') },
    { title: '岗位', dataIndex: 'job_name', render: job => job || '未填写' },
  ]
  if (showHours) {
    columns.push(
      { title: '记录数', dataIndex: 'entries', align: 'right', sorter: (a, b) => a.entries - b.entries },
      {
        title: '工时（小时）', dataIndex: 'hours', align: 'right',
        sorter: (a, b) => a.hours - b.hours, render: formatHours,
      }
    )
  }
  const compactColumns: ColumnsType<EmployeeHours> = [{
    title: '人员及部门', key: 'member',
    render: (_, person) => (
      <Stack spacing={0.5} alignItems="flex-start">
        <EmployeeLink person={person} period={period} />
        <Typography variant="body2" color="text.secondary">
          {person.department_path.join(' / ')}　{person.job_name || '岗位未填写'}
        </Typography>
        {showHours && <span>{person.entries} 条记录　{formatHours(person.hours)} 小时</span>}
      </Stack>
    ),
  }]
  return (
    <Table
      rowKey="id" size="middle" sticky={{ offsetHeader: 64 }} dataSource={rows}
      columns={compact ? compactColumns : columns} locale={{ emptyText }}
      pagination={{
        defaultPageSize: 20, simple: compact, showSizeChanger: !compact,
        pageSizeOptions: [10, 20, 50, 100], showTotal: n => `共 ${n} 人`,
      }}
    />
  )
}

export function DepartmentTotals({ members, onMissing }: {
  members: EmployeeHours[]
  onMissing?: () => void
}) {
  const stats = summarize(members)
  return (
    <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
      {[
        ['统计人数', stats.total], ['已填人数', stats.reported],
        ['未填人数', stats.missing], ['累计工时（小时）', formatHours(stats.hours)],
      ].map(([name, value]) => (
        <Box key={name} sx={{ bgcolor: '#f3f7fb', borderRadius: 1, px: 1.5, py: 1 }}>
          <Typography variant="body2" color="text.secondary">{name}</Typography>
          {name === '未填人数' && onMissing && stats.missing ? (
            <Button onClick={onMissing} aria-label="查看未填人员" sx={{ minWidth: 0, p: 0, fontSize: 20, lineHeight: 1.6 }}>
              {value}
            </Button>
          ) : (
            <Typography variant="h6">{value}</Typography>
          )}
        </Box>
      ))}
    </Box>
  )
}
