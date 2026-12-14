package handler

import (
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"

	"worktile/worktile-query-server/internal/response"
	"worktile/worktile-query-server/internal/types"
)

var beijing = time.FixedZone("Asia/Shanghai", 8*60*60)

func reportPeriod(c *gin.Context) (types.WorkPeriod, bool) {
	c.Header("Cache-Control", "no-store")
	start, startErr := time.ParseInLocation(time.DateOnly, c.Query("start"), beijing)
	end, endErr := time.ParseInLocation(time.DateOnly, c.Query("end"), beijing)
	if startErr != nil || endErr != nil || end.Before(start) || end.After(start.AddDate(0, 0, 30)) {
		response.Error(c, 400, "请选择正确的起止日期，单次最多查询 31 天")
		return types.WorkPeriod{}, false
	}
	return types.WorkPeriod{
		Start:       start.Unix(),
		End:         end.AddDate(0, 0, 1).Unix(),
		ExcludedUID: restrictedUID(c),
	}, true
}

func (h *WorkloadHandler) DepartmentHours(c *gin.Context) {
	period, ok := reportPeriod(c)
	if !ok {
		return
	}
	rows, err := h.service.DepartmentHours(c.Request.Context(), period)
	if err != nil {
		response.Error(c, 500, "查询部门工时失败")
		return
	}
	response.Success(c, rows)
}

func (h *WorkloadHandler) EmployeeHours(c *gin.Context) {
	period, ok := reportPeriod(c)
	if !ok {
		return
	}
	id, idErr := primitive.ObjectIDFromHex(c.Query("employee_id"))
	page, pageErr := strconv.ParseInt(c.DefaultQuery("page", "1"), 10, 32)
	if idErr != nil || pageErr != nil || page < 1 {
		response.Error(c, 400, "人员或页码无效")
		return
	}
	details, err := h.service.EmployeeHours(c.Request.Context(), period, id.Hex(), int(page))
	if err != nil {
		response.Error(c, 500, "查询个人工时失败")
		return
	}
	if details == nil {
		response.Error(c, 403, "该人员不在可查看的在职范围内")
		return
	}
	response.Success(c, details)
}
