import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { MockApiError, calls, lastPayload, rejectCorrection, resetCalls, seedCorrections } from "../src/services/mock/client";
import { validateRejectReason } from "../src/utils/validators";

async function gotoCorrectionTab(): Promise<void> {
  render(<KbGapsPage />);
  fireEvent.click(screen.getByTestId("tab-correction"));
  await waitFor(() => expect(screen.getByTestId("correction-panel")).toBeTruthy());
}

describe("纠错：采纳 / 驳回（原因必填）/ 已处理行无操作", () => {
  beforeEach(() => resetCalls());

  it("采纳：点击后调用 1 次，状态变已采纳，操作按钮消失", async () => {
    await gotoCorrectionTab();
    fireEvent.click(screen.getByTestId("correction-adopt-COR-2001"));
    await waitFor(() => expect(calls.adoptCorrection).toBe(1));
    await waitFor(() => expect(screen.getByTestId("correction-status-COR-2001").textContent).toBe("已采纳"));
    expect(screen.queryByTestId("correction-adopt-COR-2001")).toBeNull();
    expect(screen.getByTestId("correction-noaction-COR-2001")).not.toBeNull();
  });

  it("驳回空原因：确认 disabled，强行点击调用 0 次（反例）", async () => {
    await gotoCorrectionTab();
    fireEvent.click(screen.getByTestId("correction-reject-COR-2002"));
    const confirm = screen.getByTestId("reject-confirm") as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.rejectCorrection).toBe(0);
    expect(screen.getByTestId("reject-error").textContent).toContain("必须填写原因");
  });

  it("驳回填原因：调用 1 次，状态变已驳回，payload 带 reject_reason", async () => {
    await gotoCorrectionTab();
    fireEvent.click(screen.getByTestId("correction-reject-COR-2002"));
    fireEvent.change(screen.getByTestId("reject-reason"), { target: { value: "与 SOP 重复，退回补充差异点" } });
    const confirm = screen.getByTestId("reject-confirm") as HTMLButtonElement;
    await waitFor(() => expect(confirm.disabled).toBe(false));
    fireEvent.click(confirm);

    await waitFor(() => expect(calls.rejectCorrection).toBe(1));
    expect((lastPayload.reject as { reject_reason: string }).reject_reason).toContain("退回补充");
    await waitFor(() => expect(screen.getByTestId("correction-status-COR-2002").textContent).toBe("已驳回"));
  });

  it("已采纳/已驳回的行：操作按钮数量为 0", async () => {
    await gotoCorrectionTab();
    const locked = seedCorrections().filter((item) => item.status === "已采纳" || item.status === "已驳回");
    expect(locked.length).toBeGreaterThan(0);
    for (const item of locked) {
      expect(screen.queryByTestId(`correction-adopt-${item.id}`)).toBeNull();
      expect(screen.queryByTestId(`correction-reject-${item.id}`)).toBeNull();
    }
  });

  it("被引片段高亮：命中原文用 <mark> 包裹且文字等于 quotedHighlight", async () => {
    await gotoCorrectionTab();
    const mark = screen.getByTestId("correction-mark-COR-2001");
    expect(mark.tagName).toBe("MARK");
    expect(mark.textContent).toBe("15 个工作日");
  });

  it("回答快照超过 3 行折叠：COR-2003 可折叠，初始折叠态，点开展开", async () => {
    await gotoCorrectionTab();
    const snap = screen.getByTestId("correction-snapshot-COR-2003");
    expect(Number(snap.getAttribute("data-lines"))).toBeGreaterThan(3);
    expect(snap.getAttribute("data-collapsible")).toBe("true");
    expect(snap.getAttribute("data-expanded")).toBe("false");

    fireEvent.click(screen.getByTestId("correction-snapshot-toggle-COR-2003"));
    await waitFor(() => expect(screen.getByTestId("correction-snapshot-COR-2003").getAttribute("data-expanded")).toBe("true"));
  });

  it("纯函数与服务端闸门：空驳回原因被拒（REASON_REQUIRED）", async () => {
    expect(validateRejectReason("  ").ok).toBe(false);
    let caught: unknown = null;
    try {
      await rejectCorrection({ correctionId: "COR-2002", reason: "   " });
    } catch (error) {
      caught = error;
    }
    expect((caught as MockApiError).code).toBe("REASON_REQUIRED");
  });
});
