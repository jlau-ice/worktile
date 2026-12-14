import request from './request'
import type {
  ApiResponse, EmployeeHours, WorkDetails, WorkPeriod, WorkloadParams, PaginatedWorkload, WorkloadEntry,
} from '@/types'

export function getDepartmentHours(period: WorkPeriod, signal: AbortSignal): Promise<ApiResponse<EmployeeHours[]>> {
  return request.get('/workload/summary', { params: period, signal })
}

export function getEmployeeHours(
  employeeId: string, period: WorkPeriod, page: number, signal: AbortSignal
): Promise<ApiResponse<WorkDetails>> {
  return request.get('/workload/employee', {
    params: { ...period, employee_id: employeeId, page },
    signal,
  })
}

/**
 * 根据用户 UID 获取工时记录
 */
export function getWorkload(params: WorkloadParams): Promise<ApiResponse<PaginatedWorkload>> {
  return request.get('/workload', { params })
}

/**
 * 根据工时内容模糊查询
 */
export function searchWorkloadByContent(params: { description: string }): Promise<ApiResponse<WorkloadEntry[]>> {
  return request.get('/workload/search', { params })
}
