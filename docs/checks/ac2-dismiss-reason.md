# AC2 · 不处理必须填写原因（三层拦截 + 调用次数）

- 执行时间: 2026-11-30T20:55:40.999Z
- 运行环境: Chromium 159.0.8154.6 · viewport 1440x1080 · deviceScaleFactor 2
- 路由: /kb/admin/gaps（mock 数据，无后端依赖）
- 结果: 14/14 通过
- 证据截图: docs/screenshots/no-reason-error.png

| AC编号 | 状态项 | 期望值 | 实测值 | 结论 | 证据文件 |
| --- | --- | --- | --- | --- | --- |
| AC2 | 空原因时确认按钮 disabled | true | true | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 空原因错误提示 | 不处理必须填写原因 | 不处理必须填写原因 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 未提交前 dismissGap 调用次数 | 0 | 0 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 强行点击 disabled 按钮后调用次数仍为 | 0 | 0 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 只填全角/半角空白时按钮仍 disabled | true | true | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 空白输入的长度（3+全角+2 共 6 字符） | 6 | 6 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 空白原因强行提交后调用次数 | 0 | 0 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 填有效原因后按钮 enabled | false | false | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 字数计数控件 | 12/200 | 12/200 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 有效提交后 dismissGap 调用次数 | 1 | 1 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 提交 payload 的 dismiss_reason | 会员按单处理，不入知识库 | 会员按单处理，不入知识库 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 提交 payload 的 gap_id | GAP-1001 | GAP-1001 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 行状态变为 | 不处理 | 不处理 | PASS | docs/screenshots/no-reason-error.png |
| AC2 | 控制台错误数 | 0 | 0 | PASS | docs/screenshots/no-reason-error.png |
