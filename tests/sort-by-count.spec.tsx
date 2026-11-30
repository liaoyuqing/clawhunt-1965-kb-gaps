import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { seedGaps } from "../src/services/mock/client";
import { compareByCountDesc, isCountNonIncreasing, sortByCountDesc } from "../src/utils/sort-by-count";

/**
 * 「按次数排序」不只是 UI 顺序 —— 这里同时断言纯函数与真实渲染出来的行顺序，
 * 并覆盖「次数相等时按最近提问时间倒序」这一层。
 */
describe("按次数排序", () => {
  it("纯函数：降序，首行必为最大次数", () => {
    const sorted = sortByCountDesc(seedGaps());
    expect(isCountNonIncreasing(sorted)).toBe(true);
    const max = Math.max(...seedGaps().map((gap) => gap.count));
    expect(sorted[0]!.count).toBe(max);
  });

  it("次数相等时，按最近提问时间倒序（较晚的在前）", () => {
    const a = { ...seedGaps()[0]!, id: "GAP-A", count: 26, lastAskedAt: "2026-11-24 17:12" };
    const b = { ...seedGaps()[0]!, id: "GAP-B", count: 26, lastAskedAt: "2026-11-29 15:02" };
    expect(compareByCountDesc(a, b)).toBeGreaterThan(0); // b 更晚 → 排在 a 前
    expect(compareByCountDesc(b, a)).toBeLessThan(0);
  });

  it("渲染层：表格行的 data-count 严格不增（真实 DOM 顺序，不是只算数组）", () => {
    render(<KbGapsPage />);
    const rows = Array.from(document.querySelectorAll('[data-testid^="gap-row-"]'));
    expect(rows.length).toBeGreaterThan(1);
    const counts = rows.map((row) => Number(row.getAttribute("data-count")));
    for (let i = 1; i < counts.length; i += 1) {
      expect(counts[i - 1]).toBeGreaterThanOrEqual(counts[i]!);
    }
    // 首个数据行就是 GAP-1001（count 37，全表最大）
    expect(rows[0]!.getAttribute("data-testid")).toBe("gap-row-GAP-1001");
  });

  it("反例：故意打乱输入，排序后仍不增；未排序的原始顺序确实不是降序", () => {
    const raw = seedGaps();
    expect(isCountNonIncreasing(raw)).toBe(false); // 种子数据本身不是有序的
    expect(isCountNonIncreasing(sortByCountDesc(raw))).toBe(true);
    // 排序不改内容，只改顺序
    expect(sortByCountDesc(raw).length).toBe(raw.length);
  });
});