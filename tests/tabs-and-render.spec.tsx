import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { seedCorrections, seedGaps } from "../src/services/mock/client";

/** AC1 的结构性证据：两个页签都能切换并渲染各自的列。截图由 scripts/screenshot.mjs 补。 */
describe("AC1 两个页签渲染", () => {
  it("默认在知识缺口页签，表头含问题/次数/状态/负责人，行数等于数据量", () => {
    render(<KbGapsPage />);
    expect(screen.getByTestId("kb-gaps-page").getAttribute("data-active-tab")).toBe("gap");
    const table = screen.getByTestId("gap-table");
    const head = table.querySelector("thead")!.textContent ?? "";
    for (const column of ["问题", "示例提问", "次数", "最近提问时间", "状态", "负责人", "操作"]) {
      expect(head).toContain(column);
    }
    expect(document.querySelectorAll('[data-testid^="gap-row-"]').length).toBe(seedGaps().length);
  });

  it("切到纠错页签：表头含回答快照/被引原文片段/纠错内容/状态，行数等于数据量", async () => {
    render(<KbGapsPage />);
    fireEvent.click(screen.getByTestId("tab-correction"));
    await waitFor(() => expect(screen.getByTestId("correction-panel")).toBeTruthy());
    expect(screen.getByTestId("kb-gaps-page").getAttribute("data-active-tab")).toBe("correction");
    const table = screen.getByTestId("correction-table");
    const head = table.querySelector("thead")!.textContent ?? "";
    for (const column of ["回答快照", "被引原文片段", "纠错内容", "状态", "操作"]) {
      expect(head).toContain(column);
    }
    expect(document.querySelectorAll('[data-testid^="correction-row-"]').length).toBe(seedCorrections().length);
  });
});
