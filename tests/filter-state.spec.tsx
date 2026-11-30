import { describe, expect, it } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { seedCorrections, seedGaps } from "../src/services/mock/client";
import { applyGapFilter, matchesGapFilter } from "../src/utils/filter-state";
import { optionCount, pickSelectOption, selectValue } from "./tdesign-helpers";

/**
 * 筛选：按状态/类别，且两页签互相独立。
 *
 * 换了 TDesign 之后不能再对原生 <select> 做 fireEvent.change（TDesign Select 是
 * 「只读 input + 浮层 li 列表」，没有可写的 value setter）。这里改成真人路径：
 * 点开浮层 → 点目标选项（见 tests/tdesign-helpers.ts），断言对象仍是「可见行数」与
 * 「每行 data-status」这些业务事实，没有为了变绿而删断言。
 */
describe("筛选：按状态/类别，且两页签互相独立", () => {
  it("纯函数：空筛选返回全部；状态与类别同时命中才保留", () => {
    const gaps = seedGaps();
    expect(applyGapFilter(gaps, { status: "", category: "" }).length).toBe(gaps.length);

    const pending = applyGapFilter(gaps, { status: "待处理", category: "" });
    expect(pending.every((gap) => gap.status === "待处理")).toBe(true);

    const both = applyGapFilter(gaps, { status: "待处理", category: "会员权益" });
    expect(both.length).toBeGreaterThan(0);
    expect(matchesGapFilter(both[0]!, { status: "已解决", category: "" })).toBe(false);
  });

  it("UI：选状态后可见行数减少，且剩余行状态全为该值", async () => {
    render(<KbGapsPage />);
    const before = Number(screen.getByTestId("gap-panel").getAttribute("data-visible-count"));

    await pickSelectOption("filter-status-gap", "待处理");
    await waitFor(() => {
      const after = Number(screen.getByTestId("gap-panel").getAttribute("data-visible-count"));
      expect(after).toBeLessThan(before);
    });
    expect(selectValue("filter-status-gap")).toBe("待处理");
    const rows = Array.from(document.querySelectorAll('[data-testid^="gap-row-"]'));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.getAttribute("data-status") === "待处理")).toBe(true);
  });

  it("下拉选项来自真实数据：状态 4 项、类别 = 全部类别 + 去重类别数", () => {
    render(<KbGapsPage />);
    // 4 个状态 + 「全部状态」
    expect(optionCount("filter-status-gap")).toBe(5);
    // 「全部类别」+ 去重后的类别数
    expect(optionCount("filter-category-gap")).toBe(new Set(seedGaps().map((gap) => gap.category)).size + 1);
  });

  it("反例：浮层里不存在的选项不会把值改掉", async () => {
    render(<KbGapsPage />);
    await expect(pickSelectOption("filter-status-gap", "根本没有这个状态")).rejects.toThrow();
    expect(selectValue("filter-status-gap")).toBe("");
    expect(Number(screen.getByTestId("gap-panel").getAttribute("data-visible-count"))).toBe(seedGaps().length);
  });

  it("两页签筛选互不影响：缺口筛成「待处理」后切到纠错，纠错仍是全部", async () => {
    render(<KbGapsPage />);
    await pickSelectOption("filter-status-gap", "待处理");
    await waitFor(() => expect(selectValue("filter-status-gap")).toBe("待处理"));

    fireEvent.click(screen.getByTestId("tab-correction"));
    await waitFor(() => expect(screen.getByTestId("correction-panel")).toBeTruthy());

    expect(selectValue("filter-status-correction")).toBe("");
    expect(Number(screen.getByTestId("correction-panel").getAttribute("data-visible-count"))).toBe(seedCorrections().length);
  });

  it("纠错页签按状态筛选：待处理条数与纯函数一致", async () => {
    render(<KbGapsPage />);
    fireEvent.click(screen.getByTestId("tab-correction"));
    await waitFor(() => expect(screen.getByTestId("correction-panel")).toBeTruthy());

    const expectCount = seedCorrections().filter((item) => item.status === "待处理").length;
    await pickSelectOption("filter-status-correction", "待处理");
    await waitFor(() => {
      expect(Number(screen.getByTestId("correction-panel").getAttribute("data-visible-count"))).toBe(expectCount);
    });
  });

  it("清除筛选：重置回全部", async () => {
    render(<KbGapsPage />);
    await pickSelectOption("filter-status-gap", "待处理");
    await waitFor(() => expect(screen.getByTestId("filter-reset-gap")).toBeTruthy());
    fireEvent.click(screen.getByTestId("filter-reset-gap"));
    await waitFor(() => {
      expect(Number(screen.getByTestId("gap-panel").getAttribute("data-visible-count"))).toBe(seedGaps().length);
    });
    expect(selectValue("filter-status-gap")).toBe("");
  });
});
