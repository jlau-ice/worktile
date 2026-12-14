package service

import (
	"context"
	"errors"
	"slices"
	"testing"

	"go.mongodb.org/mongo-driver/bson/primitive"

	"worktile/worktile-query-server/internal/types"
	"worktile/worktile-query-server/internal/types/interfaces"
)

type reportFixture struct {
	interfaces.UserRepository
	interfaces.WorkloadRepository
	employees []types.ActiveEmployee
	queried   []string
	err       error
}

func (f *reportFixture) FetchActiveEmployees(context.Context) ([]types.ActiveEmployee, error) {
	return f.employees, nil
}

func (f *reportFixture) HoursByReporter(_ context.Context, _ types.WorkPeriod, uids []string) ([]types.ReporterHours, error) {
	f.queried = uids
	return []types.ReporterHours{{UID: "one", Entries: 2, Hours: 3.5}, {UID: "zero", Entries: 1}}, f.err
}

func (f *reportFixture) WorkDetails(_ context.Context, _ types.WorkPeriod, uid string, _ int) (*types.WorkDetails, error) {
	f.queried = []string{uid}
	return &types.WorkDetails{}, nil
}

func TestReportingScope(t *testing.T) {
	ctx := context.Background()
	f := &reportFixture{employees: []types.ActiveEmployee{
		{ID: primitive.NewObjectID(), UID: "one", DisplayName: "成员", DisabledAt: 1},
		{ID: primitive.NewObjectID(), UID: "two", DisplayName: "成员"},
		{ID: primitive.NewObjectID(), UID: "zero"},
		{ID: primitive.NewObjectID(), UID: "private"},
		{ID: primitive.NewObjectID()},
	}}
	s := NewWorkloadService(f, f)
	period := types.WorkPeriod{ExcludedUID: "private"}
	rows, err := s.DepartmentHours(ctx, period)
	if err != nil || len(rows) != 3 || !slices.Equal(f.queried, []string{"one", "two", "zero"}) {
		t.Fatalf("scope: %+v, %v", rows, err)
	}
	if rows[0].Hours != 3.5 || rows[0].Entries != 2 || rows[1].Entries != 0 || rows[2].Entries != 1 {
		t.Fatalf("incorrect zero, missing or duplicate-name attribution: %+v", rows)
	}
	f.queried = nil
	for _, id := range []primitive.ObjectID{f.employees[3].ID, f.employees[4].ID, primitive.NewObjectID()} {
		if data, err := s.EmployeeHours(ctx, period, id.Hex(), 1); err != nil || data != nil || f.queried != nil {
			t.Fatal("out-of-scope employee queried")
		}
	}
	if data, err := s.EmployeeHours(ctx, period, f.employees[1].ID.Hex(), 1); err != nil || data == nil || !slices.Equal(f.queried, []string{"two"}) {
		t.Fatal("detail does not use the selected employee's UID")
	}
	f.err = errors.New("query failed")
	if data, err := s.DepartmentHours(ctx, period); err == nil || data != nil {
		t.Fatal("failed query must not mark everyone as missing")
	}
}
