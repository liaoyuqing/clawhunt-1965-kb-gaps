/**
 * 用 Playwright 的 Chromium 打开构建产物真跑真截：
 * gap-tab / correction-tab / resolve-dialog / no-reason-error 四张主图，外加
 * assign-dialog / reject-dialog / doc-search-empty 三张补充图。
 * 每张图同时把当时从真实 DOM 读到的数值写进 docs/checks/screenshots-dom.json，
 * 供 evidence.mjs 与人工复核对齐（图里的数 = JSON 里的数 = 测试里的数）。
 *
 * 界面已换成 TDesign React（Tabs / Table / Select / Button / Dialog / Input / Textarea /
 * Tag / CheckTag），因此截图脚本额外记录两条「组件确实是 TDesign」的现场事实：
 *   uiKit  = main[data-ui-kit] 的值（应为 tdesign-react）
 *   tTable = 表体是不是 TDesign 的 table.t-table（而不是原生 table）
 * 下拉改成「点开浮层再点选项」，因为 TDesign Select 不是原生 <select>，selectOption 不适用。
 *
 * 前置：npm run build && npm run preview（预览端口 4195）
 * 用法：npm run shots
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const PORT = Number(process.env.PREVIEW_PORT ?? 4195);
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const ROUTE = "/kb/admin/gaps";
const OUT_DIR = path.resolve("docs", "screenshots");
const DUMP = path.resolve("docs", "checks", "screenshots-dom.json");

const viewport = { width: 1440, height: 1080 };
const deviceScaleFactor = 2;

/** 证据里只保留相对路由：本机预览地址属运行环境，不进仓库。 */
const routeOf = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search;
  } catch {
    return url;
  }
};

/** TDesign Select：点开浮层（真人也是点输入框），再点文本匹配的选项。 */
async function pickTDesignSelect(page, wrapperTestId, optionLabel) {
  await page.click(`[data-testid="${wrapperTestId}"] .t-input__inner`);
  const option = page.locator(".t-select-option", { hasText: optionLabel }).first();
  await option.waitFor({ state: "visible", timeout: 10000 });
  await option.click();
  await page.waitForFunction(
    (arg) => document.querySelector(`[data-testid="${arg.id}"]`)?.getAttribute("data-value") === arg.label,
    { id: wrapperTestId, label: optionLabel },
    { timeout: 10000 },
  );
}

const evidence = { panelRoute: ROUTE, viewport, deviceScaleFactor, shots: [] };

const browser = await chromium.launch();
await mkdir(OUT_DIR, { recursive: true });
await mkdir(path.dirname(DUMP), { recursive: true });

async function newPage() {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));
  return { page, consoleErrors };
}

async function shot(page, name, options = {}) {
  const file = path.join(OUT_DIR, name + ".png");
  await page.screenshot({ path: file, ...options });
  return "docs/screenshots/" + name + ".png";
}

function push(name, file, page, state, consoleErrors) {
  evidence.shots.push({ name, file, route: routeOf(page.url()), state, consoleErrors });
}

/** 每张图都记录当前页面的 UI 工具链现场事实。 */
const kitOf = (page) =>
  page.evaluate(() => ({
    uiKit: document.querySelector("[data-ui-kit]")?.getAttribute("data-ui-kit") ?? null,
    // TDesign Table 的类名挂在包裹 div 上（div.t-table），内层 table 的类是 t-table--layout-*
    tTable: document.querySelectorAll("div.t-table > .t-table__content > table").length,
    tButtons: document.querySelectorAll("button.t-button").length,
    tDialogs: document.querySelectorAll(".t-dialog").length,
  }));

// ---------- 1) AC1 知识缺口页签 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="gap-table"] .t-table table', { timeout: 20000 });
  await page.waitForTimeout(200);
  const file = await shot(page, "gap-tab");
  const state = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid^="gap-row-"]')];
    const head = document.querySelector('[data-testid="gap-table"] thead')?.textContent ?? "";
    return {
      activeTab: document.querySelector('[data-testid="kb-gaps-page"]')?.getAttribute("data-active-tab"),
      headColumns: ["问题", "示例提问", "次数", "最近提问时间", "状态", "负责人", "操作"].filter((c) => head.includes(c)),
      rowCount: rows.length,
      counts: rows.map((row) => Number(row.getAttribute("data-count"))),
      firstRowId: rows[0]?.getAttribute("data-testid"),
      firstRowCountText: (document.querySelector('[data-testid="gap-count-GAP-1001"]')?.textContent ?? "").trim(),
      statusTags: document.querySelectorAll('[data-testid^="gap-status-"] .t-tag').length,
      statuses: rows.map((row) => row.getAttribute("data-status")),
      lockedRows: rows.filter((row) => row.getAttribute("data-locked") === "true").length,
      pendingStat: (document.querySelector('[data-testid="stat-gap-pending"]')?.textContent ?? "").trim(),
    };
  });
  const kit = await kitOf(page);
  push("gap-tab", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT gap-tab rows=" + state.rowCount + " counts=" + state.counts.join(",") + " first=" + state.firstRowId + " uiKit=" + kit.uiKit + " statusTags=" + state.statusTags);
  await page.close();
}

// ---------- 2) AC1 纠错页签 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="tab-correction"]', { timeout: 20000 });
  await page.click('[data-testid="tab-correction"]');
  await page.waitForSelector('[data-testid="correction-table"] .t-table table', { timeout: 20000 });
  await page.waitForTimeout(200);
  const file = await shot(page, "correction-tab");
  const state = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid^="correction-row-"]')];
    const head = document.querySelector('[data-testid="correction-table"] thead')?.textContent ?? "";
    return {
      activeTab: document.querySelector('[data-testid="kb-gaps-page"]')?.getAttribute("data-active-tab"),
      headColumns: ["回答快照", "被引原文片段", "纠错内容", "状态", "操作"].filter((c) => head.includes(c)),
      rowCount: rows.length,
      statuses: rows.map((row) => row.getAttribute("data-status")),
      lockedRows: rows.filter((row) => row.getAttribute("data-locked") === "true").length,
      marks: [...document.querySelectorAll('[data-testid^="correction-mark-"]')].map((node) => ({
        testid: node.getAttribute("data-testid"),
        text: (node.textContent ?? "").trim(),
        tag: node.tagName,
      })),
      collapsible: [...document.querySelectorAll('[data-testid^="correction-snapshot-"]')]
        .filter((node) => node.getAttribute("data-collapsible") === "true")
        .map((node) => node.getAttribute("data-testid")),
    };
  });
  const kit = await kitOf(page);
  push("correction-tab", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT correction-tab rows=" + state.rowCount + " marks=" + state.marks.map((m) => m.text).join("|") + " uiKit=" + kit.uiKit);
  await page.close();
}

// ---------- 3) AC3 标记已解决：搜会员 → 选中两篇 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="gap-resolve-GAP-1001"]', { timeout: 20000 });
  await page.click('[data-testid="gap-resolve-GAP-1001"]');
  await page.waitForSelector('[data-testid="resolve-dialog"]', { timeout: 10000 });
  await page.fill('[data-testid="resolve-doc-query"]', "会员");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-searched") === "true",
    undefined,
    { timeout: 10000 },
  );
  await page.click('[data-testid="resolve-doc-DOC-0001"]');
  await page.click('[data-testid="resolve-doc-DOC-0002"]');
  await page.waitForTimeout(200);
  const file = await shot(page, "resolve-dialog");
  const state = await page.evaluate(() => {
    const results = document.querySelector('[data-testid="resolve-doc-results"]');
    const selectedTags = [...document.querySelectorAll('[data-testid^="resolve-doc-DOC-"]')].filter(
      (node) => node.getAttribute("data-selected") === "true",
    );
    return {
      dialogOpen: document.querySelector('[data-testid="resolve-dialog"]') !== null,
      searched: results?.getAttribute("data-searched"),
      resultCount: Number(results?.getAttribute("data-result-count") ?? -1),
      selectedText: (document.querySelector('[data-testid="resolve-selected"]')?.textContent ?? "").trim(),
      selectedCount: selectedTags.map((node) => node.getAttribute("data-testid")),
      checkedTags: document.querySelectorAll(".t-tag--check.t-tag--checked").length,
      dialogSelectedCount: Number(document.querySelector('[data-testid="resolve-dialog"]')?.getAttribute("data-selected-count") ?? -1),
      confirmDisabled: document.querySelector('[data-testid="resolve-confirm"]')?.disabled,
    };
  });
  const kit = await kitOf(page);
  push("resolve-dialog", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT resolve-dialog results=" + state.resultCount + " selected=" + state.selectedCount.length + " confirmedTags=" + state.checkedTags + " confirmDisabled=" + state.confirmDisabled);
  await page.close();
}

// ---------- 4) AC2 不处理未填原因：错误态 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="gap-dismiss-GAP-1001"]', { timeout: 20000 });
  await page.click('[data-testid="gap-dismiss-GAP-1001"]');
  await page.waitForSelector('[data-testid="dismiss-dialog"]', { timeout: 10000 });
  await page.waitForTimeout(200);
  const file = await shot(page, "no-reason-error");
  const state = await page.evaluate(() => ({
    dialogOpen: document.querySelector('[data-testid="dismiss-dialog"]') !== null,
    textareaIsTDesign: document.querySelector('[data-testid="dismiss-reason"]')?.classList.contains("t-textarea__inner") ?? false,
    reasonValue: (document.querySelector('[data-testid="dismiss-reason"]')?.value ?? "").length,
    countText: (document.querySelector('[data-testid="dismiss-count"]')?.textContent ?? "").trim(),
    errorText: (document.querySelector('[data-testid="dismiss-error"]')?.textContent ?? "").trim(),
    confirmDisabled: document.querySelector('[data-testid="dismiss-confirm"]')?.disabled,
  }));
  const kit = await kitOf(page);
  push("no-reason-error", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT no-reason-error confirmDisabled=" + state.confirmDisabled + " error=" + state.errorText + " tdesignTextarea=" + state.textareaIsTDesign);
  await page.close();
}

// ---------- 5) 补充：指派弹窗（TDesign Select + Dialog） ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="gap-assign-GAP-1002"]', { timeout: 20000 });
  await page.click('[data-testid="gap-assign-GAP-1002"]');
  await page.waitForSelector('[data-testid="assign-dialog"]', { timeout: 10000 });
  await page.waitForTimeout(150);
  const file = await shot(page, "assign-dialog");
  const state = await page.evaluate(() => ({
    dialogOpen: document.querySelector('[data-testid="assign-dialog"]') !== null,
    optionCount: Number(document.querySelector('[data-testid="assign-owner"]')?.getAttribute("data-option-count") ?? -1),
    selectIsTDesign: document.querySelector('[data-testid="assign-owner"] .t-select') !== null,
    confirmDisabled: document.querySelector('[data-testid="assign-confirm"]')?.disabled,
    errorText: (document.querySelector('[data-testid="assign-error"]')?.textContent ?? "").trim(),
  }));
  const kit = await kitOf(page);
  push("assign-dialog", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT assign-dialog options=" + state.optionCount + " tdesignSelect=" + state.selectIsTDesign + " confirmDisabled=" + state.confirmDisabled);
  await page.close();
}

// ---------- 6) 补充：纠错驳回弹窗 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.click('[data-testid="tab-correction"]');
  await page.waitForSelector('[data-testid="correction-reject-COR-2002"]', { timeout: 20000 });
  await page.click('[data-testid="correction-reject-COR-2002"]');
  await page.waitForSelector('[data-testid="reject-dialog"]', { timeout: 10000 });
  await page.waitForTimeout(150);
  const file = await shot(page, "reject-dialog");
  const state = await page.evaluate(() => ({
    dialogOpen: document.querySelector('[data-testid="reject-dialog"]') !== null,
    textareaIsTDesign: document.querySelector('[data-testid="reject-reason"]')?.classList.contains("t-textarea__inner") ?? false,
    confirmDisabled: document.querySelector('[data-testid="reject-confirm"]')?.disabled,
    errorText: (document.querySelector('[data-testid="reject-error"]')?.textContent ?? "").trim(),
  }));
  const kit = await kitOf(page);
  push("reject-dialog", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT reject-dialog confirmDisabled=" + state.confirmDisabled + " tdesignTextarea=" + state.textareaIsTDesign);
  await page.close();
}

// ---------- 7) 补充：文档搜索空态 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="gap-resolve-GAP-1002"]', { timeout: 20000 });
  await page.click('[data-testid="gap-resolve-GAP-1002"]');
  await page.waitForSelector('[data-testid="resolve-dialog"]', { timeout: 10000 });
  await page.fill('[data-testid="resolve-doc-query"]', "绝不存在的关键词xyz");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-searched") === "true",
    undefined,
    { timeout: 10000 },
  );
  await page.waitForTimeout(150);
  const file = await shot(page, "doc-search-empty");
  const state = await page.evaluate(() => ({
    resultCount: Number(document.querySelector('[data-testid="resolve-doc-results"]')?.getAttribute("data-result-count") ?? -1),
    emptyVisible: document.querySelector('[data-testid="resolve-doc-empty"]') !== null,
    confirmDisabled: document.querySelector('[data-testid="resolve-confirm"]')?.disabled,
  }));
  const kit = await kitOf(page);
  push("doc-search-empty", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT doc-search-empty resultCount=" + state.resultCount + " confirmDisabled=" + state.confirmDisabled);
  await page.close();
}

// ---------- 8) 补充：筛选下拉浮层（证明 Select 是 TDesign 组件） ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="filter-status-gap"] .t-input__inner', { timeout: 20000 });
  await pickTDesignSelect(page, "filter-status-gap", "待处理");
  await page.click('[data-testid="filter-status-gap"] .t-input__inner');
  const popup = page.locator(".t-select__list").first();
  await popup.waitFor({ state: "visible", timeout: 10000 });
  await page.waitForTimeout(150);
  const file = await shot(page, "filter-select");
  const state = await page.evaluate(() => ({
    popupOpen: document.querySelectorAll(".t-select__list .t-select-option").length,
    currentValue: document.querySelector('[data-testid="filter-status-gap"]')?.getAttribute("data-value"),
    visibleRows: document.querySelectorAll('[data-testid^="gap-row-"]').length,
    allPending: [...document.querySelectorAll('[data-testid^="gap-row-"]')].every(
      (node) => node.getAttribute("data-status") === "待处理",
    ),
  }));
  const kit = await kitOf(page);
  push("filter-select", file, page, { ...state, ...kit }, consoleErrors);
  console.log("SHOT filter-select options=" + state.popupOpen + " value=" + state.currentValue + " rows=" + state.visibleRows);
  await page.close();
}

await browser.close();
await writeFile(DUMP, JSON.stringify(evidence, null, 2) + "\n", "utf8");
console.log("WROTE " + evidence.shots.length + " PNG into docs/screenshots; dom evidence -> docs/checks/screenshots-dom.json");
