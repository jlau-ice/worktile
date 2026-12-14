package interfaces

import (
	"context"
	"worktile/worktile-query-server/internal/types"
)

type WorkloadService interface {
	DepartmentHours(ctx context.Context, period types.WorkPeriod) ([]types.EmployeeHours, error)
	EmployeeHours(ctx context.Context, period types.WorkPeriod, id string, page int) (*types.WorkDetails, error)
	SearchWorkload(ctx context.Context, dto types.WorkloadDTO) (types.PaginatedWorkload, error)
	SearchWorkloadByContent(ctx context.Context, dto types.WorkloadSearchDTO) ([]types.MissionAddonWorkloadEntries, error)
}

type WorkloadRepository interface {
	HoursByReporter(ctx context.Context, period types.WorkPeriod, uids []string) ([]types.ReporterHours, error)
	WorkDetails(ctx context.Context, period types.WorkPeriod, uid string, page int) (*types.WorkDetails, error)
	WorkloadByUid(ctx context.Context, dto types.WorkloadDTO) ([]types.MissionAddonWorkloadEntries, int64, error)
	WorkloadByContent(ctx context.Context, dto types.WorkloadSearchDTO) ([]types.MissionAddonWorkloadEntries, error)
}
