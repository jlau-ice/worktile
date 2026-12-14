package repository

import (
	"slices"
	"testing"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

func TestBuildDirectory(t *testing.T) {
	root, unit, group, job := primitive.NewObjectID(), primitive.NewObjectID(), primitive.NewObjectID(), primitive.NewObjectID()
	departments := []directoryDepartment{
		{ID: root, Name: "示例公司"},
		{ID: unit, Parent: root, Name: "示例部门"},
		{ID: group, Parent: unit, Name: "一组"},
	}
	users := []directoryUser{
		{ID: primitive.NewObjectID(), DisplayName: "同名成员", Department: group, Job: job, DisabledAt: 1600000000},
		{ID: primitive.NewObjectID(), DisplayName: "同名成员", Department: unit},
		{DisplayName: "无部门账号"},
		{DisplayName: "失效部门", Department: primitive.NewObjectID()},
	}

	got := buildDirectory(users, departments, []directoryJob{{ID: job, Name: "示例岗位"}})
	if len(got) != 2 {
		t.Fatalf("expected two employees, got %d", len(got))
	}
	if got[0].ID != users[0].ID || got[0].DisplayName != users[0].DisplayName ||
		!slices.Equal(got[0].DepartmentPath, []string{"示例部门", "一组"}) ||
		got[0].JobName != "示例岗位" || got[0].DisabledAt != users[0].DisabledAt {
		t.Errorf("unexpected group member: %+v", got[0])
	}
	if got[1].ID != users[1].ID || !slices.Equal(got[1].DepartmentPath, []string{"示例部门"}) || got[1].JobName != "" {
		t.Errorf("unexpected direct member: %+v", got[1])
	}
}

func TestDirectoryInvalidParents(t *testing.T) {
	a, b, orphan := primitive.NewObjectID(), primitive.NewObjectID(), primitive.NewObjectID()
	departments := []directoryDepartment{
		{ID: a, Parent: b}, {ID: b, Parent: a},
		{ID: orphan, Parent: primitive.NewObjectID()},
	}
	users := []directoryUser{{Department: a}, {Department: orphan}}
	if got := buildDirectory(users, departments, nil); got == nil || len(got) != 0 {
		t.Fatalf("expected a non-nil empty list, got %#v", got)
	}
}
