# AC1 · 两个页签与列渲染（含截图锚点）

- 执行时间: 2026-11-30T02:33:16.323Z
- 运行环境: Chromium 159.0.8154.6 · viewport 1440x1080 · deviceScaleFactor 2
- 路由: /kb/admin/gaps（mock 数据，无后端依赖）
- 结果: 9/9 通过
- 证据截图: docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png

| AC编号 | 状态项 | 期望值 | 实测值 | 结论 | 证据文件 |
| --- | --- | --- | --- | --- | --- |
| AC1 | 缺口页签默认激活 | gap | gap | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 缺口表头 7 列齐全 | 7 | 7 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 缺口行数 | 9 | 9 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 纠错页签切换后激活 | correction | correction | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 纠错表头 5 列齐全 | 5 | 5 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 纠错行数 | 6 | 6 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 被引片段高亮 <mark> 数 | 6 | 6 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 超 3 行可折叠快照数 | 1 | 1 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
| AC1 | 控制台错误数 | 0 | 0 | PASS | docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png |
