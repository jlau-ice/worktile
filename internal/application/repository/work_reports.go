package repository

import (
	"context"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"

	"worktile/worktile-query-server/internal/types"
)

const workEntries = "mission_addon_workload_entries"

// 代填记录归属 reported_by。仅在填报人未记录时退回 created_by，避免重复计算。
func reportFilter(period types.WorkPeriod, uids []string) bson.M {
	inScope := bson.M{"$in": uids}
	match := bson.M{
		"is_deleted":  0,
		"reported_at": bson.M{"$gte": period.Start, "$lt": period.End},
		"$or": bson.A{
			bson.M{"reported_by": inScope},
			bson.M{"reported_by": bson.M{"$in": bson.A{nil, ""}}, "created_by": inScope},
		},
	}
	if period.ExcludedUID != "" {
		// 受限填报人已从 uids 中剔除，也不展示由其代填的记录。
		match["created_by"] = bson.M{"$ne": period.ExcludedUID}
	}
	return match
}

func (r *workloadRepository) aggregateReport(ctx context.Context, pipeline mongo.Pipeline, rows any) error {
	opts := options.Aggregate().SetMaxTime(8 * time.Second).SetAllowDiskUse(false)
	cursor, err := r.db.Collection(workEntries).Aggregate(ctx, pipeline, opts)
	if err != nil {
		return err
	}
	defer cursor.Close(ctx)
	return cursor.All(ctx, rows)
}

func (r *workloadRepository) HoursByReporter(ctx context.Context, period types.WorkPeriod, uids []string) ([]types.ReporterHours, error) {
	reporter := bson.M{"$ifNull": bson.A{"$reported_by", ""}}
	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: reportFilter(period, uids)}},
		{{Key: "$group", Value: bson.M{
			"_id":     bson.M{"$cond": bson.A{bson.M{"$eq": bson.A{reporter, ""}}, "$created_by", "$reported_by"}},
			"hours":   bson.M{"$sum": "$duration"},
			"entries": bson.M{"$sum": 1},
		}}},
	}
	var rows []types.ReporterHours
	err := r.aggregateReport(ctx, pipeline, &rows)
	return rows, err
}

func (r *workloadRepository) WorkDetails(ctx context.Context, period types.WorkPeriod, uid string, page int) (*types.WorkDetails, error) {
	// 全期汇总和当前页共用同一批记录，只为当前页关联项目和任务。
	items := mongo.Pipeline{
		{{Key: "$sort", Value: bson.D{{Key: "reported_at", Value: -1}, {Key: "_id", Value: -1}}}},
		{{Key: "$skip", Value: int64(page-1) * types.WorkDetailsPageSize}},
		{{Key: "$limit", Value: types.WorkDetailsPageSize}},
		{{Key: "$lookup", Value: bson.M{
			"from": "mission_projects", "localField": "project_id", "foreignField": "_id", "as": "project",
		}}},
		{{Key: "$lookup", Value: bson.M{
			"from": "mission_tasks", "localField": "task_id", "foreignField": "_id", "as": "task",
		}}},
		{{Key: "$project", Value: bson.M{
			"reported_at": 1, "duration": 1, "description": 1,
			"project_name": bson.M{"$arrayElemAt": bson.A{"$project.name", 0}},
			"task_title":   bson.M{"$arrayElemAt": bson.A{"$task.title", 0}},
		}}},
	}
	totals := mongo.Pipeline{
		{{Key: "$group", Value: bson.M{
			"_id": nil, "hours": bson.M{"$sum": "$duration"}, "entries": bson.M{"$sum": 1},
			"ids": bson.M{"$addToSet": "$project_id"},
		}}},
		{{Key: "$project", Value: bson.M{
			"hours": 1, "entries": 1,
			"projects": bson.M{"$size": bson.M{"$setDifference": bson.A{"$ids", bson.A{nil, ""}}}},
		}}},
	}
	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: reportFilter(period, []string{uid})}},
		{{Key: "$project", Value: bson.M{
			"project_id": 1, "task_id": 1, "description": 1, "reported_at": 1, "duration": 1,
		}}},
		{{Key: "$facet", Value: bson.M{"items": items, "totals": totals}}},
		{{Key: "$replaceRoot", Value: bson.M{"newRoot": bson.M{"$mergeObjects": bson.A{
			bson.M{"$arrayElemAt": bson.A{"$totals", 0}}, bson.M{"items": "$items"},
		}}}}},
	}
	var results []types.WorkDetails
	if err := r.aggregateReport(ctx, pipeline, &results); err != nil {
		return nil, err
	}
	details := types.WorkDetails{Items: []types.WorkDetail{}}
	if len(results) > 0 {
		details = results[0]
	}
	details.PageSize = types.WorkDetailsPageSize
	return &details, nil
}
