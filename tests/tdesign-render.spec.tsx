import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { seedGaps } from "../src/services/mock/client";

/**
 * 组件库约束：界面必须跑在 TDesign React 上（买方退返点）。
 *
 * 每条都是「正例 + 反例」成对写：
 *   正例断言 TDesign 的 DOM 特征确实存在（.t-table / .t-select / .t-dialog / .t-button / .t-tag），
 *   反例断言旧的原生实现已经彻底消失（裸 <table>、原生 <select>、手写弹窗遮罩 div）。
 * 只断言正例的话，「换回原生元素」也能过；只断言反例的话，「渲染成空 div」也能过。
 */
describe("界面由 TDesign 组件渲染（AC1 的组件约束）", () => {
  it("表格是 TDesign Table：div.t-table 包着 table，且没有裸 table", () => {
    const { container } = render(<KbGapsPage />);
    const wrap = screen.getByTestId("gap-table");
    // 正例：TDesign Table 的结构（外层 div.t-table > div.t-table__content > table）
    expect(wrap.querySelector("div.t-table")).not.toBeNull();
    expect(wrap.querySelector("div.t-table > div.t-table__content > table")).not.toBeNull();
    // 反例：不再是手写 CSS 的 <table class="kb-table">，容器里只有 TDesign 那一张表
    expect(wrap.querySelectorAll("table").length).toBe(1);
    expect(wrap.querySelector("table.kb-table")).toBeNull();
    // 表头 7 列由 columns 驱动，th 上带 TDesign 的 data-colkey
    expect(wrap.querySelectorAll("th[data-colkey]").length).toBe(7);
    expect(container.querySelectorAll("div.t-table").length).toBe(1);
  });

  it("行锚点挂到 TDesign 渲染出的真 <tr> 上，行顺序既读 DOM 又与排序纯函数一致", () => {
    render(<KbGapsPage />);
    const rows = Array.from(document.querySelectorAll('[data-testid^="gap-row-"]'));
    expect(rows.length).toBe(seedGaps().length);
    // 反例：锚点不能落在 tbody/包装 div 上 —— 必须每行都是 tr，否则「读 DOM 行序」不成立
    expect(rows.every((row) => row.tagName === "TR")).toBe(true);
    expect(rows.every((row) => row.closest("table.t-table--layout-auto") !== null)).toBe(true);
    const counts = rows.map((row) => Number(row.getAttribute("data-count")));
    expect(counts.join(",")).toBe("37,31,26,26,22,15,12,9,8");
  });

  it("筛选下拉是 TDesign Select：容器内有 .t-select，页面上没有原生 select", () => {
    const { container } = render(<KbGapsPage />);
    for (const testId of ["filter-status-gap", "filter-category-gap"]) {
      const wrapper = screen.getByTestId(testId);
      expect(wrapper.querySelector(".t-select")).not.toBeNull();
      expect(wrapper.querySelector("input.t-input__inner")).not.toBeNull();
    }
    // 反例：全页原生 <select> 数为 0（旧实现是两个 select）
    expect(container.querySelectorAll("select").length).toBe(0);
    expect(container.querySelectorAll(".t-select").length).toBe(2);
  });

  it("弹窗是 TDesign Dialog：渲染到 body 的 portal，且不再是手写遮罩 + 手写卡片", async () => {
    render(<KbGapsPage />);
    fireEvent.click(screen.getByTestId("gap-dismiss-GAP-1001"));
    await waitFor(() => expect(screen.getByTestId("dismiss-dialog")).toBeTruthy());
    const dialog = screen.getByTestId("dismiss-dialog");
    // 正例：根节点就是 TDesign 的弹窗容器，带遮罩与关闭按钮
    expect(dialog.className).toContain("t-dialog");
    expect(document.querySelector(".t-dialog__mask")).not.toBeNull();
    expect(document.body.contains(dialog)).toBe(true);
    // 反例：不再有手写的 .kb-dialog-mask / .kb-dialog 卡片
    expect(document.querySelectorAll(".kb-dialog-mask").length).toBe(0);
    expect(document.querySelectorAll(".kb-dialog").length).toBe(0);
  });

  it("按钮是真 <button class=\"t-button\">：disabled 落在原生属性上，不是靠 CSS 变灰", async () => {
    render(<KbGapsPage />);
    const assign = screen.getByTestId("gap-assign-GAP-1001") as HTMLButtonElement;
    expect(assign.tagName).toBe("BUTTON");
    expect(assign.className).toContain("t-button");
    // 反例：不能是 TDesign 默认的 div[type=button]（那种元素没有原生 disabled）
    expect(assign.getAttribute("type")).toBe("button");
    expect(document.querySelectorAll("div.t-button[type=\"button\"]").length).toBe(0);

    fireEvent.click(screen.getByTestId("gap-dismiss-GAP-1001"));
    await waitFor(() => expect(screen.getByTestId("dismiss-confirm")).toBeTruthy());
    const confirm = screen.getByTestId("dismiss-confirm") as HTMLButtonElement;
    expect(confirm.tagName).toBe("BUTTON");
    expect(confirm.disabled).toBe(true);
    expect(confirm.hasAttribute("disabled")).toBe(true);
  });

  it("状态列是 TDesign Tag，且主题随状态变化（不是同一套 class）", () => {
    render(<KbGapsPage />);
    const pending = screen.getByTestId("gap-status-GAP-1001").querySelector(".t-tag");
    expect(pending).not.toBeNull();
    expect(pending!.className).toContain("t-tag--warning");
    // GAP-1003 是「已指派」，主题必须不同 —— 反例：写死一个 class 就过不了这条
    const assigned = screen.getByTestId("gap-status-GAP-1003").querySelector(".t-tag");
    expect(assigned!.className).toContain("t-tag--primary");
    expect(assigned!.className).not.toBe(pending!.className);
    // 反例：旧的 .kb-badge 手写标签已经不存在
    expect(document.querySelectorAll(".kb-badge").length).toBe(0);
  });
});
