package service

import (
	"context"

	"worktile/worktile-query-server/internal/types"
)

// 工时按当前可查看的在职名单汇总，受限人员不能计入未填名单。
func (s *workloadService) visibleEmployees(ctx context.Context, period types.WorkPeriod) ([]types.ActiveEmployee, error) {
	employees, err := s.users.FetchActiveEmployees(ctx)
	if err != nil {
		return nil, err
	}
	visible := make([]types.ActiveEmployee, 0, len(employees))
	for _, employee := range employees {
		if employee.UID != "" && employee.UID != period.ExcludedUID {
			visible = append(visible, employee)
		}
	}
	return visible, nil
}

func (s *workloadService) DepartmentHours(ctx context.Context, period types.WorkPeriod) ([]types.EmployeeHours, error) {
	employees, err := s.visibleEmployees(ctx, period)
	if err != nil {
		return nil, err
	}
	result := make([]types.EmployeeHours, len(employees))
	if len(employees) == 0 {
		return result, nil
	}

	uids := make([]string, len(employees))
	for i, employee := range employees {
		uids[i] = employee.UID
	}
	totals, err := s.repo.HoursByReporter(ctx, period, uids)
	if err != nil {
		return nil, err
	}
	byUID := make(map[string]types.ReporterHours, len(totals))
	for _, total := range totals {
		byUID[total.UID] = total
	}
	for i, employee := range employees {
		result[i] = types.EmployeeHours{ActiveEmployee: employee, ReporterHours: byUID[employee.UID]}
	}
	return result, nil
}

func (s *workloadService) EmployeeHours(ctx context.Context, period types.WorkPeriod, id string, page int) (*types.WorkDetails, error) {
	employees, err := s.visibleEmployees(ctx, period)
	if err != nil {
		return nil, err
	}
	for _, employee := range employees {
		if employee.ID.Hex() == id {
			return s.repo.WorkDetails(ctx, period, employee.UID, page)
		}
	}
	return nil, nil
}
