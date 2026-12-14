package types

import "go.mongodb.org/mongo-driver/bson/primitive"

const WorkDetailsPageSize = 10

// WorkPeriod 使用北京时间的自然日，区间为 [Start, End)。
type WorkPeriod struct {
	Start, End  int64
	ExcludedUID string
}

type ReporterHours struct {
	UID     string  `bson:"_id" json:"-"`
	Hours   float64 `bson:"hours" json:"hours"`
	Entries int64   `bson:"entries" json:"entries"`
}

type EmployeeHours struct {
	ActiveEmployee
	ReporterHours
}

type WorkDetail struct {
	ID          primitive.ObjectID `bson:"_id" json:"id"`
	Description string             `bson:"description" json:"description"`
	Duration    float64            `bson:"duration" json:"duration"`
	ReportedAt  int64              `bson:"reported_at" json:"reported_at"`
	ProjectName string             `bson:"project_name" json:"project_name"`
	TaskTitle   string             `bson:"task_title" json:"task_title"`
}

type WorkDetails struct {
	Items    []WorkDetail `bson:"items" json:"items"`
	Entries  int64        `bson:"entries" json:"entries"`
	Hours    float64      `bson:"hours" json:"hours"`
	Projects int          `bson:"projects" json:"projects"`
	PageSize int          `json:"page_size"`
}
