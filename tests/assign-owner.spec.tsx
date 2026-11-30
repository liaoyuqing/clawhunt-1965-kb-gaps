import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { MockApiError, assignGap, calls, lastPayload, resetCalls, seedGaps } from "../src/services/mock/client";
import { validateAssignOwner } from "../src/utils/validators";
import { pickSelectOption, selectValue } from "./tdesign-helpers";

describe("指派负责人：未选不可提交，选中后 status 与负责人同步", () => {
  beforeEach(() => resetCalls());

  it("未选负责人：确认按钮 disabled，点击调用 0 次", async () => {
    render(<KbGapsPage />);
    fireEvent.click(screen.getByTestId("gap-assign-GAP-1001"));
    const confirm = screen.getByTestId("assign-confirm") as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.assignGap).toBe(0);
    expect(screen.getByTestId("assign-error").textContent).toContain("请选择负责人");
  });

  it("选中负责人后提交：调用 1 次，行状态变已指派且负责人显示姓名", async () => {
    render(<KbGapsPage />);
    fireEvent.click(screen.getByTestId("gap-assign-GAP-1001"));
    await pickSelectOption("assign-owner", "陆知行（场地运营）");
    expect(selectValue("assign-owner")).toBe("M-247");
    const confirm = screen.getByTestId("assign-confirm") as HTMLButtonElement;
    await waitFor(() => expect(confirm.disabled).toBe(false));
    fireEvent.click(confirm);

    await waitFor(() => expect(calls.assignGap).toBe(1));
    expect((lastPayload.assign as { owner_id: string }).owner_id).toBe("M-247");
    await waitFor(() => expect(screen.getByTestId("gap-status-GAP-1001").textContent).toBe("已指派"));
    expect(screen.getByTestId("gap-owner-GAP-1001").textContent).toBe("陆知行");
  });

  it("纯函数：空串与空白都拒绝，正常 id 通过", () => {
    expect(validateAssignOwner("").ok).toBe(false);
    expect(validateAssignOwner("   ").ok).toBe(false);
    expect(validateAssignOwner("M-118").ok).toBe(true);
  });

  it("服务端闸门：assignGap({ownerId:''}) 抛 OWNER_REQUIRED", async () => {
    let caught: unknown = null;
    try {
      await assignGap({ gapId: "GAP-1001", ownerId: "" });
    } catch (error) {
      caught = error;
    }
    expect((caught as MockApiError).code).toBe("OWNER_REQUIRED");
  });

  it("已解决 / 不处理（终态）的行不再渲染任何操作按钮", () => {
    render(<KbGapsPage />);
    const locked = seedGaps().filter((gap) => gap.status === "已解决" || gap.status === "不处理");
    expect(locked.length).toBeGreaterThan(0);
    for (const gap of locked) {
      expect(screen.queryByTestId(`gap-assign-${gap.id}`)).toBeNull();
      expect(screen.queryByTestId(`gap-resolve-${gap.id}`)).toBeNull();
      expect(screen.queryByTestId(`gap-dismiss-${gap.id}`)).toBeNull();
      expect(screen.getByTestId(`gap-noaction-${gap.id}`)).not.toBeNull();
    }
  });

  it("已指派（非终态）的行仍可继续标记已解决 / 不处理，但不再需要重新指派", () => {
    render(<KbGapsPage />);
    const assigned = seedGaps().filter((gap) => gap.status === "已指派");
    expect(assigned.length).toBeGreaterThan(0);
    for (const gap of assigned) {
      expect(screen.getByTestId(`gap-resolve-${gap.id}`)).toBeTruthy();
      expect(screen.getByTestId(`gap-dismiss-${gap.id}`)).toBeTruthy();
    }
  });
});