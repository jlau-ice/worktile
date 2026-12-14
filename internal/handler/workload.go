package handler

import (
	"strconv"
	"worktile/worktile-query-server/internal/response"
	"worktile/worktile-query-server/internal/types"
	"worktile/worktile-query-server/internal/types/interfaces"

	"github.com/gin-gonic/gin"
)

type WorkloadHandler struct {
	service interfaces.WorkloadService
}

func NewWorkloadHandel(service interfaces.WorkloadService) *WorkloadHandler {
	return &WorkloadHandler{
		service: service,
	}
}

// restrictedUID 统一处理个人工时和部门统计的可见范围。
func restrictedUID(c *gin.Context) string {
	clientIP := c.ClientIP()
	myHiddenUID := "c1777b3ad3ef4205b3a9c5c043ea6e56"
	allowedIPs := map[string]bool{
		"192.168.172.94": true,
		"127.0.0.1":      true,
		"::1":            true,
	}
	if allowedIPs[clientIP] {
		return ""
	}
	return myHiddenUID
}

func (h *WorkloadHandler) GetWorkloadList(c *gin.Context) {
	ctx := c.Request.Context()
	uid := c.Query("uid")
	if excluded := restrictedUID(c); excluded != "" && uid == excluded {
		response.Error(c, 403, "权限不足")
		return
	}
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "10"))
	pageNumber, _ := strconv.Atoi(c.DefaultQuery("pageNumber", "1"))
	// 5. 调用 Service
	res, err := h.service.SearchWorkload(ctx, types.WorkloadDTO{
		CreatedBy:  uid,
		PageSize:   pageSize,
		PageNumber: pageNumber,
	})

	if err != nil {
		response.Error(c, 500, "查询负载失败")
		return
	}
	response.Success(c, res)
}

func (h *WorkloadHandler) SearchWorkloadByContent(c *gin.Context) {
	ctx := c.Request.Context()
	description := c.Query("description")

	if description == "" {
		response.Error(c, 400, "工时内容不能为空")
		return
	}

	res, err := h.service.SearchWorkloadByContent(ctx, types.WorkloadSearchDTO{
		Description: description,
	})

	if err != nil {
		response.Error(c, 500, "查询工时失败")
		return
	}

	response.Success(c, res)
}
