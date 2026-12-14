import { useState } from 'react'
import { Box, Button, TextField, Typography } from '@mui/material'
import type { WorkPeriod } from '@/types'
import { periodError, preset, today } from '@/utils/workPeriod'

interface Props {
  value: WorkPeriod
  onChange: (value: WorkPeriod) => void
  mode: 'hours' | 'missing' | 'employee'
}

export function PeriodPicker({ value, onChange, mode }: Props) {
  const single = mode === 'missing'
  const [shortcut, setShortcut] = useState<string>(mode === 'hours' ? '本周' : '今天')
  const error = periodError(value)
  const options = {
    hours: ['今天', '昨天', '本周', '本月'],
    missing: ['今天', '昨天'],
    employee: ['今天', '本周', '近7天', '近30天'],
  } as const
  // 周一和月初可能有多个快捷选项对应同一天，只高亮一个。
  const matches = options[mode].filter(name => {
    const range = preset(name)
    return value.start === range.start && value.end === range.end
  })
  const active = matches.find(name => name === shortcut) ?? matches[0]
  const fieldProps = {
    type: 'date', size: 'small', sx: { flex: '1 1 140px', maxWidth: 180 },
    slotProps: { htmlInput: { max: today() }, inputLabel: { shrink: true } },
  } as const
  return (
    <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
      <TextField
        {...fieldProps}
        label={single ? '查询日期' : '开始日期'}
        value={value.start}
        onChange={({ target }) => onChange({ start: target.value, end: single ? target.value : value.end })}
      />
      {!single && (
        <TextField
          {...fieldProps}
          label="结束日期"
          value={value.end}
          onChange={({ target }) => onChange({ ...value, end: target.value })}
        />
      )}
      <Box display="flex" gap={0.5} flexWrap="wrap">
        {options[mode].map(name => {
          const selected = active === name
          return (
            <Button
              key={name} size="small" sx={{ minWidth: 46 }} aria-pressed={selected}
              variant={selected ? 'contained' : 'text'} disableElevation
              onClick={() => {
                setShortcut(name)
                onChange(preset(name))
              }}
            >
              {name}
            </Button>
          )
        })}
      </Box>
      {error && <Typography color="error" variant="body2" width="100%" role="alert">{error}</Typography>}
    </Box>
  )
}
