import { Routes, Route } from 'react-router-dom'
import { MainLayout } from '@/layouts'
import {
  ActiveEmployeesPage, ContentSearchPage, DepartmentPage, HomePage, PlaceholderPage, UserManagementPage,
} from '@/pages'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="workload" element={<HomePage />} />
        <Route path="content-search" element={<ContentSearchPage />} />
        <Route path="users" element={<UserManagementPage />} />
        <Route path="active-employees" element={<ActiveEmployeesPage />} />
        <Route path="departments" element={<DepartmentPage key="directory" mode="directory" />} />
        <Route path="department-workload" element={<DepartmentPage key="hours" mode="hours" />} />
        <Route path="missing-workload" element={<DepartmentPage key="missing" mode="missing" />} />
        <Route path="settings" element={<PlaceholderPage title="系统设置" />} />
      </Route>
    </Routes>
  )
}
