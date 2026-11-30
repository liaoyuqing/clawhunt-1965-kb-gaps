import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { MockApiError, calls, dismissGap, lastPayload, resetCalls } from "../src/services/mock/client";
import { REASON_MAX, validateDismissReason } from "../src/utils/validators";

/**
 * AC2「不处理必须填原因」——正例 + 反例双向断言。
 * 反例的关键不是按钮变灰，而是「点了也没发请求」：calls.dismissGap 必须停在 0。
 */

async function openDismiss(gapId: string): Promise<HTMLElement> {
  render(<KbGapsPage />);
  fireEvent.click(screen.getByTestId(`gap-dismiss-${gapId}`));
  return screen.getByTestId("dismiss-dialog");
}

describe("AC2 不处理：原因必填（三层拦截）", () => {
  beforeEach(() => resetCalls());

  it("空原因：确认按钮 disabled，且强行点击后 mock 调用次数仍为 0", async () => {
    await openDismiss("GAP-1001");
    const confirm = screen.getByTestId("dismiss-confirm") as HTMLButtonElement;

    expect(confirm.disabled).toBe(true);
    // 反例：试图绕过 UI 直接触发
    fireEvent.click(confirm);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.dismissGap).toBe(0);
    expect(lastPayload.dismiss).toBeNull();
    // 错误提示存在，说明不是静默失败
    expect(screen.getByTestId("dismiss-error").textContent).toContain("必须填写原因");
  });

  it("只填空白字符（含全角空格）：仍视为空，按钮 disabled 且调用 0", async () => {
    await openDismiss("GAP-1001");
    const box = screen.getByTestId("dismiss-reason") as HTMLTextAreaElement;

    fireEvent.change(box, { target: { value: "  \u3000  \t " } });
    await waitFor(() => expect(screen.getByTestId("dismiss-count").textContent).toContain("/ " + REASON_MAX));

    const confirm = screen.getByTestId("dismiss-confirm") as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.dismissGap).toBe(0);
  });

  it("填 1 个字后按钮 enabled，同一路径提交恰好 1 次，payload 带 gap_id 与去空白原因", async () => {
    await openDismiss("GAP-1001");
    const box = screen.getByTestId("dismiss-reason") as HTMLTextAreaElement;

    fireEvent.change(box, { target: { value: "  个案处理  " } });
    const confirm = screen.getByTestId("dismiss-confirm") as HTMLButtonElement;
    await waitFor(() => expect(confirm.disabled).toBe(false));

    fireEvent.click(confirm);
    await waitFor(() => expect(calls.dismissGap).toBe(1));
    expect(lastPayload.dismiss).toEqual({ gap_id: "GAP-1001", dismiss_reason: "个案处理" });
    // 行状态被改成不处理，操作按钮消失
    await waitFor(() => expect(screen.getByTestId("gap-status-GAP-1001").textContent).toBe("不处理"));
    expect(screen.queryByTestId("gap-noaction-GAP-1001")).not.toBeNull();
  });

  it("长度边界：200 字放行、201 字被 maxLength 截断到 200（输入控件硬上限）", async () => {
    await openDismiss("GAP-1001");
    const box = screen.getByTestId("dismiss-reason") as HTMLTextAreaElement;
    expect(box.maxLength).toBe(REASON_MAX);

    const user = userEvent.setup();
    await user.click(box);
    await user.keyboard("测".repeat(REASON_MAX + 1));

    expect(box.value.length).toBe(REASON_MAX);
    expect(screen.getByTestId("dismiss-count").textContent?.replace(/\s/g, "")).toBe(`${REASON_MAX}/${REASON_MAX}`);
  });

  it("纯函数层：空白与超长分别返回不同错误（反例必须红）", () => {
    expect(validateDismissReason("   ").ok).toBe(false);
    expect(validateDismissReason("   ").error).toContain("必须填写原因");
    const tooLong = validateDismissReason("字".repeat(REASON_MAX + 1));
    expect(tooLong.ok).toBe(false);
    expect(tooLong.error).toContain(`最多 ${REASON_MAX} 字`);
    expect(validateDismissReason("合理原因").ok).toBe(true);
  });

  it("服务端闸门：绕过 UI 直接调用 dismissGap('') 抛 REASON_REQUIRED（不是静默成功）", async () => {
    let caught: unknown = null;
    try {
      await dismissGap({ gapId: "GAP-1001", reason: "   " });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MockApiError);
    expect((caught as MockApiError).code).toBe("REASON_REQUIRED");
    expect(calls.dismissGap).toBe(1); // 请求确实发出，但被服务端拒绝
  });
});
