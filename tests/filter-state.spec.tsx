import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { seedCorrections, seedGaps } from "../src/services/mock/client";
import { applyGapFilter, matchesGapFilter } from "../src/utils/filter-state";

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
    fireEvent.change(screen.getByTestId("filter-status-gap"), { target: { value: "待处理" } });
    await waitFor(() => {
      const after = Number(screen.getByTestId("gap-panel").getAttribute("data-visible-count"));
      expect(after).toBeLessThan(before);
    });
    const rows = Array.from(document.querySelectorAll('[data-testid^="gap-row-"]'));
    expect(rows.every((row) => row.getAttribute("data-status") === "待处理")).toBe(true);
  });

  it("两页签筛选互不影响：缺口筛成「待处理」后切到纠错，纠错仍是全部", async () => {
    render(<KbGapsPage />);
    fireEvent.change(screen.getByTestId("filter-status-gap"), { target: { value: "待处理" } });
    await waitFor(() => expect(document.querySelector('[data-testid="gap-panel"]')).not.toBeNull());

    fireEvent.click(screen.getByTestId("tab-correction"));
    await waitFor(() => expect(screen.getByTestId("correction-panel")).toBeTruthy());

    const correctionStatus = screen.getByTestId("filter-status-correction") as HTMLSelectElement;
    expect(correctionStatus.value).toBe("");
    expect(Number(screen.getByTestId("correction-panel").getAttribute("data-visible-count"))).toBe(seedCorrections().length);
  });

  it("纠错页签按状态筛选：待处理条数与纯函数一致", async () => {
    render(<KbGapsPage />);
    fireEvent.click(screen.getByTestId("tab-correction"));
    await waitFor(() => expect(screen.getByTestId("correction-panel")).toBeTruthy());

    const expectCount = seedCorrections().filter((item) => item.status === "待处理").length;
    fireEvent.change(screen.getByTestId("filter-status-correction"), { target: { value: "待处理" } });
    await waitFor(() => {
      expect(Number(screen.getByTestId("correction-panel").getAttribute("data-visible-count"))).toBe(expectCount);
    });
  });

  it("清除筛选：重置回全部", async () => {
    render(<KbGapsPage />);
    fireEvent.change(screen.getByTestId("filter-status-gap"), { target: { value: "待处理" } });
    await waitFor(() => expect(screen.getByTestId("filter-reset-gap")).toBeTruthy());
    fireEvent.click(screen.getByTestId("filter-reset-gap"));
    await waitFor(() => {
      expect(Number(screen.getByTestId("gap-panel").getAttribute("data-visible-count"))).toBe(seedGaps().length);
    });
  });
});