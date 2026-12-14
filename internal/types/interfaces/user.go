package interfaces

import (
	"context"

	"worktile/worktile-query-server/internal/types"
)

type UserService interface {
	GetActiveEmployees(ctx context.Context) ([]types.ActiveEmployee, error)
	SearchUsers(ctx context.Context, name string) ([]types.User, error)
	GetUsersByPage(ctx context.Context, dto types.UserPageDTO) (*types.PaginatedUsers, error)
}

type UserRepository interface {
	FetchActiveEmployees(ctx context.Context) ([]types.ActiveEmployee, error)
	FetchByName(ctx context.Context, name string) ([]types.User, error)
	FetchByPage(ctx context.Context, dto types.UserPageDTO) (*types.PaginatedUsers, error)
}
