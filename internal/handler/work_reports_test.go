package handler

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func TestReportPeriod(t *testing.T) {
	for _, tc := range []struct {
		query string
		days  int
	}{
		{"start=2026-01-01&end=2026-01-01", 1},
		{"start=2026-01-01&end=2026-01-31", 31},
		{"start=2026-01-01&end=2026-02-01", 0},
		{"start=2026-01-03&end=2026-01-01", 0},
		{"start=2026-02-30&end=2026-03-01", 0},
		{"end=2026-01-01", 0},
	} {
		t.Run(tc.query, func(t *testing.T) {
			c, _ := gin.CreateTestContext(httptest.NewRecorder())
			c.Request = httptest.NewRequest("GET", "/?"+tc.query, nil)
			period, ok := reportPeriod(c)
			if ok != (tc.days > 0) {
				t.Fatalf("accepted=%v", ok)
			}
			if ok && (period.Start != time.Date(2025, 12, 31, 16, 0, 0, 0, time.UTC).Unix() || period.End-period.Start != int64(tc.days)*86400) {
				t.Fatalf("wrong Shanghai day boundaries: %+v", period)
			}
		})
	}
}
