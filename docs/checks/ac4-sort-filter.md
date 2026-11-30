# AC4 · 按次数排序与按状态筛选

- 执行时间: 2026-11-30T20:55:40.999Z
- 运行环境: Chromium 159.0.8154.6 · viewport 1440x1080 · deviceScaleFactor 2
- 路由: /kb/admin/gaps（mock 数据，无后端依赖）
- 结果: 11/11 通过
- 证据截图: docs/screenshots/gap-tab.png

| AC编号 | 状态项 | 期望值 | 实测值 | 结论 | 证据文件 |
| --- | --- | --- | --- | --- | --- |
| AC4 | 表格行次数严格不增 | true | true | PASS | docs/screenshots/gap-tab.png |
| AC4 | 首行次数为全表最大 37 | 37 | 37 | PASS | docs/screenshots/gap-tab.png |
| AC4 | 首行是 GAP-1001 | gap-row-GAP-1001 | gap-row-GAP-1001 | PASS | docs/screenshots/gap-tab.png |
| AC4 | 完整次数序列 | 37,31,26,26,22,15,12,9,8 | 37,31,26,26,22,15,12,9,8 | PASS | docs/screenshots/gap-tab.png |
| AC4 | 筛选前可见行数 | 9 | 9 | PASS | docs/screenshots/gap-tab.png |
| AC4 | 筛选「待处理」后可见行数 | 5 | 5 | PASS | docs/screenshots/gap-tab.png |
| AC4 | 筛选后所有行状态均为待处理 | true | true | PASS | docs/screenshots/gap-tab.png |
| AC4 | 筛选后排序仍不增 | true | true | PASS | docs/screenshots/gap-tab.png |
| AC4 | 切到纠错页签后其状态筛选值（互不影响） |  |  | PASS | docs/screenshots/gap-tab.png |
| AC4 | 纠错页签可见行数（未被缺口筛选影响） | 6 | 6 | PASS | docs/screenshots/gap-tab.png |
| AC4 | 控制台错误数 | 0 | 0 | PASS | docs/screenshots/gap-tab.png |
