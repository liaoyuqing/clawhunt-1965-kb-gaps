import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { KbGapsPage } from "../src/pages/kb/admin/gaps";
import { MockApiError, calls, lastPayload, resetCalls, resolveGap } from "../src/services/mock/client";
import { SEARCH_DEBOUNCE_MS } from "../src/pages/kb/admin/gaps/ResolveDialog";
import { validateResolveDocs } from "../src/utils/validators";

/**
 * AC3「标记已解决必须先关联文档」——正例 + 反例。
 * 还要证明：文档选择器真能搜出结果（搜「会员」≥1 条），而搜不到时是空态且不能提交。
 */

function openResolve(gapId: string): void {
  render(<KbGapsPage />);
  fireEvent.click(screen.getByTestId(`gap-resolve-${gapId}`));
}

async function searchAndWait(keyword: string): Promise<number> {
  const input = screen.getByTestId("resolve-doc-query") as HTMLInputElement;
  fireEvent.change(input, { target: { value: keyword } });
  await waitFor(
    () => {
      const wrap = screen.getByTestId("resolve-doc-results");
      expect(wrap.getAttribute("data-searched")).toBe("true");
    },
    { timeout: 2000 },
  );
  return Number(screen.getByTestId("resolve-doc-results").getAttribute("data-result-count"));
}

describe("AC3 标记已解决：必须先选关联文档", () => {
  beforeEach(() => resetCalls());

  it("未选文档：确认按钮 disabled，强行点击调用次数为 0", async () => {
    openResolve("GAP-1001");
    const confirm = screen.getByTestId("resolve-confirm") as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.resolveGap).toBe(0);
    expect(lastPayload.resolve).toBeNull();
  });

  it("文档选择器能搜出结果：搜「会员」命中 ≥1（实测多条）", async () => {
    openResolve("GAP-1001");
    const count = await searchAndWait("会员");
    expect(count).toBeGreaterThanOrEqual(1);
    expect(screen.queryByTestId("resolve-doc-DOC-0001")).not.toBeNull();
    expect(calls.searchDocs).toBe(1);
  });

  it("防抖：连续快速输入只发 1 次搜索请求（300ms 合并）", async () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(300);
    openResolve("GAP-1001");
    const input = screen.getByTestId("resolve-doc-query") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "会" } });
    fireEvent.change(input, { target: { value: "会员" } });
    fireEvent.change(input, { target: { value: "会员权" } });
    await waitFor(() => expect(screen.getByTestId("resolve-doc-results").getAttribute("data-searched")).toBe("true"), { timeout: 2000 });
    expect(calls.searchDocs).toBe(1);
  });

  it("多选：已选数随点击增长，提交 payload 的 linked_doc_id 长度 === 选中数", async () => {
    openResolve("GAP-1001");
    await searchAndWait("会员");

    fireEvent.click(screen.getByTestId("resolve-doc-DOC-0001"));
    fireEvent.click(screen.getByTestId("resolve-doc-DOC-0002"));
    await waitFor(() => expect(screen.getByTestId("resolve-selected").textContent).toContain("已选 2 篇"));

    const confirm = screen.getByTestId("resolve-confirm") as HTMLButtonElement;
    await waitFor(() => expect(confirm.disabled).toBe(false));
    fireEvent.click(confirm);

    await waitFor(() => expect(calls.resolveGap).toBe(1));
    const payload = lastPayload.resolve as { linked_doc_id: string[] };
    expect(Array.isArray(payload.linked_doc_id)).toBe(true);
    expect(payload.linked_doc_id.length).toBe(2);
    expect(payload.linked_doc_id.sort()).toEqual(["DOC-0001", "DOC-0002"]);
  });

  it("搜不到：显示空态且提交仍被禁用（反例必须红）", async () => {
    openResolve("GAP-1001");
    const count = await searchAndWait("绝不存在的关键词xyz");
    expect(count).toBe(0);
    expect(screen.queryByTestId("resolve-doc-empty")).not.toBeNull();
    const confirm = screen.getByTestId("resolve-confirm") as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.resolveGap).toBe(0);
  });

  it("纯函数与服务端闸门：空 docIds 一律拒绝", async () => {
    expect(validateResolveDocs([]).ok).toBe(false);
    expect(validateResolveDocs(["  "]).ok).toBe(false);
    expect(validateResolveDocs(["DOC-0001", "DOC-0001"]).value).toEqual(["DOC-0001"]);

    let caught: unknown = null;
    try {
      await resolveGap({ gapId: "GAP-1001", docIds: [] });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(MockApiError);
    expect((caught as MockApiError).code).toBe("DOC_REQUIRED");
  });
});
