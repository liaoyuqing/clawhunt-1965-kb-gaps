# AC3 · 标记已解决必须先关联文档（含文档搜索）

- 执行时间: 2026-11-30T02:33:16.323Z
- 运行环境: Chromium 159.0.8154.6 · viewport 1440x1080 · deviceScaleFactor 2
- 路由: /kb/admin/gaps（mock 数据，无后端依赖）
- 结果: 18/18 通过
- 证据截图: docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png

| AC编号 | 状态项 | 期望值 | 实测值 | 结论 | 证据文件 |
| --- | --- | --- | --- | --- | --- |
| AC3 | 未选文档时确认按钮 disabled | true | true | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 未搜索前搜索态 | false | false | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 未提交前 resolveGap 调用次数 | 0 | 0 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 强行点击后 resolveGap 调用次数 | 0 | 0 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜「会员」命中条数 ≥1 | true | true | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜「会员」命中条数 | 3 | 3 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜索请求次数（300ms 防抖，1 次输入） | 1 | 1 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 选中 2 篇后的已选文案 | 已选 2 篇 | 已选 2 篇 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 选中 2 篇后按钮 enabled | false | false | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 提交后 resolveGap 调用次数 | 1 | 1 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | payload.linked_doc_id 长度 === 选中数 | 2 | 2 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | payload.linked_doc_id | DOC-0001,DOC-0002 | DOC-0001,DOC-0002 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 行状态变为 | 已解决 | 已解决 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜不到时结果数 | 0 | 0 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜不到时空态文案可见 | true | true | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜不到时确认按钮 disabled | true | true | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 搜不到时强行提交 resolveGap 调用次数 | 0 | 0 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
| AC3 | 控制台错误数 | 0 | 0 | PASS | docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png |
