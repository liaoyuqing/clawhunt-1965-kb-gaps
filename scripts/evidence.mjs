/**
 * 真浏览器 E2E 取证：用 Playwright 打开构建产物，逐条做 AC 的正例与反例操作，
 * 把每一步的「期望值 / 实测值」写进 docs/checks/*.md（固定字段表格），
 * 并把原始数据另存 docs/checks/*.json。所有数字都来自这一次真实执行。
 *
 * 前置（生产构建与证据构建各起一个预览，证据构建在 4195，生产构建在 4196）：
 *   npm run build && npm run preview            # 4195，生产构建
 *   npm run build:evidence && npm run preview:evidence   # 4195，evidence 构建
 * 本脚本从一份 dist 里只能看到一个模式，因此用 PROD_URL 指向生产构建的预览：
 *   PROD_URL=http://localhost:4196 BASE_URL=http://localhost:4195 node scripts/evidence.mjs
 *
 * 采集口径：只读 window.__kbProbe（evidence 构建独有的快照），脚本先在一个**生产构建**
 * 的页面上断言 window.__kbProbe / window.__kbCalls / window.__kbLastPayload 三者均为
 * undefined（打印 PROBE_ABSENT_IN_PRODUCTION_BUILD=true），再对 evidence 构建跑全部 52 条。
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const PORT = Number(process.env.PREVIEW_PORT ?? 4195);
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const PROD_URL = process.env.PROD_URL ?? "";
const ROUTE = "/kb/admin/gaps";
const CHECK_DIR = path.resolve("docs", "checks");
const viewport = { width: 1440, height: 1080 };
const deviceScaleFactor = 2;
const startedAt = new Date();

await mkdir(CHECK_DIR, { recursive: true });

const browser = await chromium.launch();
const browserVersion = browser.version();

const acRows = { ac1: [], ac2: [], ac3: [], ac4: [] };
const raw = { route: ROUTE, viewport, deviceScaleFactor, browserVersion, at: startedAt.toISOString(), prodProbe: {}, scenarios: {} };
let allPass = true;

const row = (ac, item, expect, actual) => ({
  ac,
  item,
  expect,
  actual,
  pass: String(expect) === String(actual),
});

async function open() {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  return { page, consoleErrors };
}

const callsOf = (page) => page.evaluate(() => ({ ...(window.__kbProbe?.calls ?? {}) }));
const lastPayloadOf = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__kbProbe?.lastPayload ?? {})));
/** 对 disabled 按钮强行派发 click：用来证明「UI 灰掉」之外还有处理器早退与客户端闸门。 */
const forceClick = (page, testid) =>
  page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (el) el.click();
  }, testid);

/**
 * TDesign Select 不是原生 <select>（DOM 是只读 input + 浮层 li 列表），
 * page.selectOption 对它无效。这里走真人路径：点输入框展开浮层 → 点文本匹配的选项，
 * 再等外层容器的 data-value 变成目标值。找不到控件/选项直接抛错（让证据红，不静默跳过）。
 */
async function pickTDesignSelect(page, wrapperTestId, optionLabel) {
  const control = `[data-testid="${wrapperTestId}"] .t-input__inner`;
  await page.waitForSelector(control, { timeout: 10000 });
  await page.click(control);
  const option = page.locator(".t-select-option", { hasText: optionLabel }).first();
  await option.waitFor({ state: "visible", timeout: 10000 });
  await option.click();
  await page.waitForFunction(
    (arg) => document.querySelector(`[data-testid="${arg.id}"]`)?.getAttribute("data-value") === arg.label,
    { id: wrapperTestId, label: optionLabel },
    { timeout: 10000 },
  );
}

// ============ 0：生产构建不挂任何 window 钩子（反向断言） ============
{
  if (!PROD_URL) {
    console.log("PROBE_ABSENT_IN_PRODUCTION_BUILD=false reason=PROD_URL_NOT_SET");
    raw.prodProbe = { url: null, checked: false, reason: "PROD_URL_NOT_SET", ok: false };
    allPass = false;
  } else {
    const page = await browser.newPage({ viewport, deviceScaleFactor });
    await page.goto(PROD_URL + ROUTE, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="gap-table"]', { timeout: 20000 });
    const seen = await page.evaluate(() => ({
      probe: typeof window.__kbProbe,
      legacyCalls: typeof window.__kbCalls,
      legacyPayload: typeof window.__kbLastPayload,
      kbKeys: Object.keys(window).filter((k) => k.startsWith("__kb")),
      rows: document.querySelectorAll('[data-testid^="gap-row-"]').length,
    }));
    const ok = seen.probe === "undefined" && seen.legacyCalls === "undefined" && seen.legacyPayload === "undefined" && seen.kbKeys.length === 0;
    if (!ok) allPass = false;
    raw.prodProbe = { url: PROD_URL, checked: true, ...seen, ok };
    console.log("PROBE_ABSENT_IN_PRODUCTION_BUILD=" + ok);
    console.log(`PROD_PROBE window.__kbProbe=${seen.probe} window.__kbCalls=${seen.legacyCalls} __kb* keys=[${seen.kbKeys.join(",")}] rows=${seen.rows}`);
    await page.close();
  }
}

// ============ 0b：界面确实跑在 TDesign 组件上（反向断言：没有原生控件残留） ============
{
  const { page, consoleErrors } = await open();
  await page.waitForSelector('[data-testid="gap-table"] .t-table table', { timeout: 20000 });
  const kit = await page.evaluate(() => ({
    uiKit: document.querySelector("[data-ui-kit]")?.getAttribute("data-ui-kit") ?? null,
    tTabs: document.querySelectorAll(".t-tabs").length,
    // TDesign Table 的类名挂在包裹 div 上（div.t-table），内层 table 的类是 t-table--layout-*
    tTable: document.querySelectorAll("div.t-table > .t-table__content > table").length,
    tButton: document.querySelectorAll("button.t-button").length,
    tSelect: document.querySelectorAll(".t-select").length,
    tTag: document.querySelectorAll(".t-tag").length,
    nativeSelect: document.querySelectorAll("select").length,
    nativeDialogMask: document.querySelectorAll(".kb-dialog-mask").length,
  }));
  const ok = kit.uiKit === "tdesign-react" && kit.tTabs >= 1 && kit.tTable >= 1 && kit.tButton >= 3 && kit.tSelect >= 2 && kit.nativeSelect === 0;
  if (!ok) allPass = false;
  raw.uiKit = { ...kit, ok, consoleErrors };
  console.log("TDESIGN_UIKIT=" + ok);
  console.log(
    `TDESIGN_DOM data-ui-kit=${kit.uiKit} .t-tabs=${kit.tTabs} div.t-table>table=${kit.tTable} button.t-button=${kit.tButton} .t-select=${kit.tSelect} .t-tag=${kit.tTag} 原生select=${kit.nativeSelect} 旧弹窗遮罩=${kit.nativeDialogMask}`,
  );
  await page.close();
}

// ============ AC1：两个页签 ============
{
  const { page, consoleErrors } = await open();
  await page.waitForSelector('[data-testid="gap-table"]', { timeout: 20000 });
  const gap = await page.evaluate(() => {
    const head = document.querySelector('[data-testid="gap-table"] thead')?.textContent ?? "";
    const rows = [...document.querySelectorAll('[data-testid^="gap-row-"]')];
    return {
      activeTab: document.querySelector('[data-testid="kb-gaps-page"]')?.getAttribute("data-active-tab"),
      columns: ["问题", "示例提问", "次数", "最近提问时间", "状态", "负责人", "操作"].filter((c) => head.includes(c)).length,
      rowCount: rows.length,
    };
  });
  await page.click('[data-testid="tab-correction"]');
  await page.waitForSelector('[data-testid="correction-table"]', { timeout: 20000 });
  const corr = await page.evaluate(() => {
    const head = document.querySelector('[data-testid="correction-table"] thead')?.textContent ?? "";
    const rows = [...document.querySelectorAll('[data-testid^="correction-row-"]')];
    return {
      activeTab: document.querySelector('[data-testid="kb-gaps-page"]')?.getAttribute("data-active-tab"),
      columns: ["回答快照", "被引原文片段", "纠错内容", "状态", "操作"].filter((c) => head.includes(c)).length,
      rowCount: rows.length,
      marks: document.querySelectorAll('[data-testid^="correction-mark-"]').length,
      collapsible: [...document.querySelectorAll('[data-testid^="correction-snapshot-"]')].filter((n) => n.getAttribute("data-collapsible") === "true").length,
    };
  });
  acRows.ac1.push(row("AC1", "缺口页签默认激活", "gap", gap.activeTab));
  acRows.ac1.push(row("AC1", "缺口表头 7 列齐全", 7, gap.columns));
  acRows.ac1.push(row("AC1", "缺口行数", 9, gap.rowCount));
  acRows.ac1.push(row("AC1", "纠错页签切换后激活", "correction", corr.activeTab));
  acRows.ac1.push(row("AC1", "纠错表头 5 列齐全", 5, corr.columns));
  acRows.ac1.push(row("AC1", "纠错行数", 6, corr.rowCount));
  acRows.ac1.push(row("AC1", "被引片段高亮 <mark> 数", 6, corr.marks));
  acRows.ac1.push(row("AC1", "超 3 行可折叠快照数", 1, corr.collapsible));
  acRows.ac1.push(row("AC1", "控制台错误数", 0, consoleErrors.length));
  raw.scenarios.ac1 = { gap, corr, consoleErrors };
  await page.close();
}

// ============ AC2：不处理必须填原因 ============
{
  const { page, consoleErrors } = await open();
  await page.waitForSelector('[data-testid="gap-dismiss-GAP-1001"]', { timeout: 20000 });
  await page.click('[data-testid="gap-dismiss-GAP-1001"]');
  await page.waitForSelector('[data-testid="dismiss-dialog"]', { timeout: 10000 });

  const initial = await page.evaluate(() => ({
    disabled: document.querySelector('[data-testid="dismiss-confirm"]')?.disabled,
    error: (document.querySelector('[data-testid="dismiss-error"]')?.textContent ?? "").trim(),
  }));
  const calls0 = await callsOf(page);
  acRows.ac2.push(row("AC2", "空原因时确认按钮 disabled", true, initial.disabled));
  acRows.ac2.push(row("AC2", "空原因错误提示", "不处理必须填写原因", initial.error));
  acRows.ac2.push(row("AC2", "未提交前 dismissGap 调用次数", 0, calls0.dismissGap));

  await forceClick(page, "dismiss-confirm");
  await page.waitForTimeout(120);
  const afterForce = await callsOf(page);
  acRows.ac2.push(row("AC2", "强行点击 disabled 按钮后调用次数仍为", 0, afterForce.dismissGap));

  await page.fill('[data-testid="dismiss-reason"]', "   \u3000  ");
  const blank = await page.evaluate(() => ({
    disabled: document.querySelector('[data-testid="dismiss-confirm"]')?.disabled,
    len: (document.querySelector('[data-testid="dismiss-reason"]')?.value ?? "").length,
  }));
  acRows.ac2.push(row("AC2", "只填全角/半角空白时按钮仍 disabled", true, blank.disabled));
  acRows.ac2.push(row("AC2", "空白输入的长度（3+全角+2 共 6 字符）", 6, blank.len));
  await forceClick(page, "dismiss-confirm");
  await page.waitForTimeout(120);
  acRows.ac2.push(row("AC2", "空白原因强行提交后调用次数", 0, (await callsOf(page)).dismissGap));

  await page.fill('[data-testid="dismiss-reason"]', "会员按单处理，不入知识库");
  const filled = await page.evaluate(() => ({
    disabled: document.querySelector('[data-testid="dismiss-confirm"]')?.disabled,
    count: (document.querySelector('[data-testid="dismiss-count"]')?.textContent ?? "").replace(/\s/g, ""),
  }));
  acRows.ac2.push(row("AC2", "填有效原因后按钮 enabled", false, filled.disabled));
  acRows.ac2.push(row("AC2", "字数计数控件", "12/200", filled.count));
  await page.click('[data-testid="dismiss-confirm"]');
  await page.waitForFunction(() => window.__kbProbe?.calls?.dismissGap === 1, undefined, { timeout: 5000 });
  const payload = await lastPayloadOf(page);
  const statusText = await page.evaluate(() => (document.querySelector('[data-testid="gap-status-GAP-1001"]')?.textContent ?? "").trim());
  acRows.ac2.push(row("AC2", "有效提交后 dismissGap 调用次数", 1, (await callsOf(page)).dismissGap));
  acRows.ac2.push(row("AC2", "提交 payload 的 dismiss_reason", "会员按单处理，不入知识库", payload.dismiss?.dismiss_reason));
  acRows.ac2.push(row("AC2", "提交 payload 的 gap_id", "GAP-1001", payload.dismiss?.gap_id));
  acRows.ac2.push(row("AC2", "行状态变为", "不处理", statusText));
  acRows.ac2.push(row("AC2", "控制台错误数", 0, consoleErrors.length));
  raw.scenarios.ac2 = { initial, calls0, afterForce, blank, filled, calls1: await callsOf(page), payload, statusText, consoleErrors };
  await page.close();
}

// ============ AC3：标记已解决必须先选文档 ============
{
  const { page, consoleErrors } = await open();
  await page.waitForSelector('[data-testid="gap-resolve-GAP-1001"]', { timeout: 20000 });
  await page.click('[data-testid="gap-resolve-GAP-1001"]');
  await page.waitForSelector('[data-testid="resolve-dialog"]', { timeout: 10000 });

  const initial = await page.evaluate(() => ({
    disabled: document.querySelector('[data-testid="resolve-confirm"]')?.disabled,
    searched: document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-searched"),
    selected: (document.querySelector('[data-testid="resolve-selected"]')?.textContent ?? "").trim(),
  }));
  acRows.ac3.push(row("AC3", "未选文档时确认按钮 disabled", true, initial.disabled));
  acRows.ac3.push(row("AC3", "未搜索前搜索态", "false", initial.searched));
  acRows.ac3.push(row("AC3", "未提交前 resolveGap 调用次数", 0, (await callsOf(page)).resolveGap));
  await forceClick(page, "resolve-confirm");
  await page.waitForTimeout(120);
  acRows.ac3.push(row("AC3", "强行点击后 resolveGap 调用次数", 0, (await callsOf(page)).resolveGap));

  await page.fill('[data-testid="resolve-doc-query"]', "会员");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-searched") === "true",
    undefined,
    { timeout: 10000 },
  );
  const search = await page.evaluate(() => ({
    resultCount: Number(document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-result-count") ?? -1),
    titles: [...document.querySelectorAll('[data-testid^="resolve-doc-DOC-"]')].map((n) => (n.querySelector(".kb-doclist__title")?.textContent ?? "").trim()),
  }));
  acRows.ac3.push(row("AC3", "搜「会员」命中条数 ≥1", true, search.resultCount >= 1));
  acRows.ac3.push(row("AC3", "搜「会员」命中条数", 3, search.resultCount));
  acRows.ac3.push(row("AC3", "搜索请求次数（300ms 防抖，1 次输入）", 1, (await callsOf(page)).searchDocs));

  await page.click('[data-testid="resolve-doc-DOC-0001"]');
  await page.click('[data-testid="resolve-doc-DOC-0002"]');
  const picked = await page.evaluate(() => ({
    selectedText: (document.querySelector('[data-testid="resolve-selected"]')?.textContent ?? "").trim(),
    selectedCount: Number(document.querySelector('[data-testid="resolve-dialog"]')?.getAttribute("data-selected-count") ?? -1),
    disabled: document.querySelector('[data-testid="resolve-confirm"]')?.disabled,
  }));
  acRows.ac3.push(row("AC3", "选中 2 篇后的已选文案", "已选 2 篇", picked.selectedText));
  acRows.ac3.push(row("AC3", "选中 2 篇后按钮 enabled", false, picked.disabled));
  await page.click('[data-testid="resolve-confirm"]');
  await page.waitForFunction(() => window.__kbProbe?.calls?.resolveGap === 1, undefined, { timeout: 5000 });
  const payload = await lastPayloadOf(page);
  const docIds = payload.resolve?.linked_doc_id ?? [];
  acRows.ac3.push(row("AC3", "提交后 resolveGap 调用次数", 1, (await callsOf(page)).resolveGap));
  acRows.ac3.push(row("AC3", "payload.linked_doc_id 长度 === 选中数", 2, docIds.length));
  acRows.ac3.push(row("AC3", "payload.linked_doc_id", "DOC-0001,DOC-0002", [...docIds].sort().join(",")));
  acRows.ac3.push(row("AC3", "行状态变为", "已解决", await page.evaluate(() => (document.querySelector('[data-testid="gap-status-GAP-1001"]')?.textContent ?? "").trim())));

  // 反例：搜不到 → 空态 + 不能提交
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="gap-resolve-GAP-1002"]', { timeout: 20000 });
  await page.click('[data-testid="gap-resolve-GAP-1002"]');
  await page.waitForSelector('[data-testid="resolve-dialog"]', { timeout: 10000 });
  await page.fill('[data-testid="resolve-doc-query"]', "绝不存在的关键词xyz");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-searched") === "true",
    undefined,
    { timeout: 10000 },
  );
  const empty = await page.evaluate(() => ({
    resultCount: Number(document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-result-count") ?? -1),
    emptyVisible: document.querySelector('[data-testid="resolve-doc-empty"]') !== null,
    disabled: document.querySelector('[data-testid="resolve-confirm"]')?.disabled,
  }));
  acRows.ac3.push(row("AC3", "搜不到时结果数", 0, empty.resultCount));
  acRows.ac3.push(row("AC3", "搜不到时空态文案可见", true, empty.emptyVisible));
  acRows.ac3.push(row("AC3", "搜不到时确认按钮 disabled", true, empty.disabled));
  await forceClick(page, "resolve-confirm");
  await page.waitForTimeout(120);
  acRows.ac3.push(row("AC3", "搜不到时强行提交 resolveGap 调用次数", 0, (await callsOf(page)).resolveGap));
  acRows.ac3.push(row("AC3", "控制台错误数", 0, consoleErrors.length));
  raw.scenarios.ac3 = { initial, search, picked, docIds, empty, consoleErrors };
  await page.close();
}

// ============ AC4：按次数排序 + 筛选 ============
{
  const { page, consoleErrors } = await open();
  await page.waitForSelector('[data-testid="gap-table"]', { timeout: 20000 });
  const sort = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid^="gap-row-"]')];
    const counts = rows.map((r) => Number(r.getAttribute("data-count")));
    let nonIncreasing = true;
    for (let i = 1; i < counts.length; i += 1) if (counts[i - 1] < counts[i]) nonIncreasing = false;
    return { counts, nonIncreasing, firstId: rows[0]?.getAttribute("data-testid"), firstCount: counts[0] };
  });
  acRows.ac4.push(row("AC4", "表格行次数严格不增", true, sort.nonIncreasing));
  acRows.ac4.push(row("AC4", "首行次数为全表最大 37", 37, sort.firstCount));
  acRows.ac4.push(row("AC4", "首行是 GAP-1001", "gap-row-GAP-1001", sort.firstId));
  acRows.ac4.push(row("AC4", "完整次数序列", "37,31,26,26,22,15,12,9,8", sort.counts.join(",")));

  const beforeFilter = await page.evaluate(() => Number(document.querySelector('[data-testid="gap-panel"]')?.getAttribute("data-visible-count")));
  await pickTDesignSelect(page, "filter-status-gap", "待处理");
  await page.waitForTimeout(150);
  const filtered = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid^="gap-row-"]')];
    const counts = rows.map((r) => Number(r.getAttribute("data-count")));
    let nonIncreasing = true;
    for (let i = 1; i < counts.length; i += 1) if (counts[i - 1] < counts[i]) nonIncreasing = false;
    return {
      visible: rows.length,
      allPending: rows.every((r) => r.getAttribute("data-status") === "待处理"),
      nonIncreasing,
    };
  });
  acRows.ac4.push(row("AC4", "筛选前可见行数", 9, beforeFilter));
  acRows.ac4.push(row("AC4", "筛选「待处理」后可见行数", 5, filtered.visible));
  acRows.ac4.push(row("AC4", "筛选后所有行状态均为待处理", true, filtered.allPending));
  acRows.ac4.push(row("AC4", "筛选后排序仍不增", true, filtered.nonIncreasing));

  await page.click('[data-testid="tab-correction"]');
  await page.waitForSelector('[data-testid="correction-table"]', { timeout: 10000 });
  const independent = await page.evaluate(() => ({
    correctionStatus: document.querySelector('[data-testid="filter-status-correction"]')?.getAttribute("data-value"),
    correctionVisible: Number(document.querySelector('[data-testid="correction-panel"]')?.getAttribute("data-visible-count")),
  }));
  acRows.ac4.push(row("AC4", "切到纠错页签后其状态筛选值（互不影响）", "", independent.correctionStatus));
  acRows.ac4.push(row("AC4", "纠错页签可见行数（未被缺口筛选影响）", 6, independent.correctionVisible));
  acRows.ac4.push(row("AC4", "控制台错误数", 0, consoleErrors.length));
  raw.scenarios.ac4 = { sort, beforeFilter, filtered, independent, consoleErrors };
  await page.close();
}

await browser.close();

const acTitle = {
  ac1: "AC1 · 两个页签与列渲染（含截图锚点）",
  ac2: "AC2 · 不处理必须填写原因（三层拦截 + 调用次数）",
  ac3: "AC3 · 标记已解决必须先关联文档（含文档搜索）",
  ac4: "AC4 · 按次数排序与按状态筛选",
};
const acEvidence = {
  ac1: "docs/screenshots/gap-tab.png, docs/screenshots/correction-tab.png",
  ac2: "docs/screenshots/no-reason-error.png",
  ac3: "docs/screenshots/resolve-dialog.png, docs/screenshots/doc-search-empty.png",
  ac4: "docs/screenshots/gap-tab.png",
};

for (const key of ["ac1", "ac2", "ac3", "ac4"]) {
  const rows = acRows[key];
  const failed = rows.filter((r) => !r.pass);
  if (failed.length) allPass = false;
  const head = [
    `# ${acTitle[key]}`,
    "",
    `- 执行时间: ${startedAt.toISOString()}`,
    `- 运行环境: Chromium ${browserVersion} · viewport ${viewport.width}x${viewport.height} · deviceScaleFactor ${deviceScaleFactor}`,
    `- 路由: ${ROUTE}（mock 数据，无后端依赖）`,
    `- 结果: ${rows.length - failed.length}/${rows.length} 通过`,
    `- 证据截图: ${acEvidence[key]}`,
    "",
    "| AC编号 | 状态项 | 期望值 | 实测值 | 结论 | 证据文件 |",
    "| --- | --- | --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.ac} | ${r.item} | ${r.expect} | ${r.actual} | ${r.pass ? "PASS" : "FAIL"} | ${acEvidence[key]} |`),
    "",
  ].join("\n");
  const name = { ac1: "ac1-tabs.md", ac2: "ac2-dismiss-reason.md", ac3: "ac3-resolve-doc.md", ac4: "ac4-sort-filter.md" }[key];
  await writeFile(path.join(CHECK_DIR, name), head, "utf8");
  console.log(`WROTE docs/checks/${name}  ${rows.length - failed.length}/${rows.length} PASS${failed.length ? "  FAILED: " + failed.map((f) => f.item).join("; ") : ""}`);
}

await writeFile(path.join(CHECK_DIR, "e2e-raw.json"), JSON.stringify(raw, null, 2) + "\n", "utf8");
console.log("WROTE docs/checks/e2e-raw.json");
if (!allPass) {
  console.log("EVIDENCE FAILED");
  process.exitCode = 1;
} else {
  console.log("EVIDENCE ALL PASS");
}