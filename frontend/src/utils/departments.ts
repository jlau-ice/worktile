import type { EmployeeHours } from '@/types'

export interface Department {
  key: string
  name: string
  path: string[]
  children: Department[]
  members: EmployeeHours[]
  direct: EmployeeHours[]
}

const names = new Intl.Collator('zh-CN', { numeric: true })

function makeUnit(path: string[]): Department {
  return {
    key: JSON.stringify(path), path, name: path[path.length - 1] || '全部部门',
    children: [], members: [], direct: [],
  }
}

// 使用整条路径区分不同上级下的同名小组。每人只在直属节点和各级祖先中各计一次。
export function buildDepartments(rows: EmployeeHours[]) {
  const root = makeUnit([])
  const index = new Map([[root.key, root]])
  const sorted = [...rows].sort((a, b) =>
    names.compare(a.department_path.join('/'), b.department_path.join('/')) ||
    names.compare(a.display_name, b.display_name)
  )
  for (const person of sorted) {
    let unit = root
    unit.members.push(person)
    for (const name of person.department_path) {
      const path = [...unit.path, name]
      let next = index.get(JSON.stringify(path))
      if (!next) {
        next = makeUnit(path)
        unit.children.push(next)
        index.set(next.key, next)
      }
      next.members.push(person)
      unit = next
    }
    unit.direct.push(person)
  }
  return { root, index }
}

export function summarize(members: EmployeeHours[]) {
  const reported = members.filter(person => person.entries > 0).length
  return {
    total: members.length, reported, missing: members.length - reported,
    hours: members.reduce((sum, person) => sum + person.hours, 0),
  }
}
