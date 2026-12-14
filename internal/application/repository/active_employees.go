package repository

import (
	"context"
	"slices"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"

	"worktile/worktile-query-server/internal/types"
)

type directoryUser struct {
	ID          primitive.ObjectID `bson:"_id"`
	UID         string             `bson:"uid"`
	DisplayName string             `bson:"display_name"`
	Department  primitive.ObjectID `bson:"department"`
	Job         primitive.ObjectID `bson:"job"`
	DisabledAt  int64              `bson:"disabled_at"`
}

type directoryDepartment struct {
	ID     primitive.ObjectID `bson:"_id"`
	Parent primitive.ObjectID `bson:"parent"`
	Name   string             `bson:"name"`
}

type directoryJob struct {
	ID   primitive.ObjectID `bson:"_id"`
	Name string             `bson:"name"`
}

func findDirectoryRows[T any](ctx context.Context, collection *mongo.Collection, filter, projection bson.M) ([]T, error) {
	cursor, err := collection.Find(ctx, filter, options.Find().SetProjection(projection))
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)
	var rows []T
	if err := cursor.All(ctx, &rows); err != nil {
		return nil, err
	}
	return rows, nil
}

func (r *userRepository) FetchActiveEmployees(ctx context.Context) ([]types.ActiveEmployee, error) {
	// disabled_at 可能保留历史值，当前在职状态以 status 为准。
	active := bson.M{"status": 1, "is_deleted": 0}
	users, err := findDirectoryRows[directoryUser](ctx, r.db.Collection("users"), active,
		bson.M{"uid": 1, "display_name": 1, "department": 1, "job": 1, "disabled_at": 1})
	if err != nil {
		return nil, err
	}
	departments, err := findDirectoryRows[directoryDepartment](ctx, r.db.Collection("departments"), active,
		bson.M{"name": 1, "parent": 1})
	if err != nil {
		return nil, err
	}
	jobs, err := findDirectoryRows[directoryJob](ctx, r.db.Collection("team_jobs"),
		bson.M{"is_deleted": 0}, bson.M{"name": 1})
	if err != nil {
		return nil, err
	}
	return buildDirectory(users, departments, jobs), nil
}

func buildDirectory(users []directoryUser, departments []directoryDepartment, jobs []directoryJob) []types.ActiveEmployee {
	units := make(map[primitive.ObjectID]directoryDepartment, len(departments))
	for _, unit := range departments {
		units[unit.ID] = unit
	}
	titles := make(map[primitive.ObjectID]string, len(jobs))
	for _, job := range jobs {
		titles[job.ID] = job.Name
	}

	employees := make([]types.ActiveEmployee, 0, len(users))
	for _, user := range users {
		// 只计入有有效部门归属的成员，排除未分配部门的管理和助手账号。
		path := departmentPath(user.Department, units)
		if len(path) == 0 {
			continue
		}
		employees = append(employees, types.ActiveEmployee{
			ID:             user.ID,
			UID:            user.UID,
			DisplayName:    user.DisplayName,
			DepartmentPath: path,
			JobName:        titles[user.Job],
			DisabledAt:     user.DisabledAt,
		})
	}
	return employees
}

func departmentPath(id primitive.ObjectID, units map[primitive.ObjectID]directoryDepartment) []string {
	var path []string
	for !id.IsZero() {
		unit, ok := units[id]
		if !ok || len(path) >= len(units) {
			// 上级已删除或出现循环引用，无法确定有效的组织归属。
			return nil
		}
		if unit.Parent.IsZero() && len(path) != 0 {
			break // 省略公司根节点，直接挂在根节点的人员仍显示其归属。
		}
		path = append(path, unit.Name)
		id = unit.Parent
	}
	slices.Reverse(path)
	return path
}
