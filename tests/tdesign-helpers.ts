import { fireEvent, screen, waitFor } from "@testing-library/react";

/**
 * 与 TDesign Select 交互的测试辅助。
 *
 * TDesign 的 Select 不是原生 <select>：真实 DOM 是「外层 div + 只读 input + 浮层里的
 * li.t-select-option」。所以「换选项」必须模拟真人路径：先点内层 input 打开浮层，
 * 再点目标 li。这样断言仍然落在组件真实行为上，不是直接调 setState。
 *
 * 失败的姿态也要明确：找不到控件或选项直接抛错（会让用例红），不会静默跳过。
 */
export async function pickSelectOption(wrapperTestId: string, optionLabel: string): Promise<void> {
  const wrapper = screen.getByTestId(wrapperTestId);
  const trigger = wrapper.querySelector(".t-input__inner") as HTMLInputElement | null;
  if (!trigger) throw new Error(`[pickSelectOption] ${wrapperTestId} 内找不到 TDesign Select 的触发输入框`);

  fireEvent.mouseDown(trigger);
  fireEvent.click(trigger);

  const option = await waitFor(
    () => {
      const hit = Array.from(document.querySelectorAll(".t-select-option")).find(
        (node) => (node.textContent ?? "").trim() === optionLabel,
      );
      if (!hit) throw new Error(`[pickSelectOption] 浮层里找不到选项「${optionLabel}」`);
      return hit as HTMLElement;
    },
    { timeout: 3000 },
  );
  fireEvent.click(option);

  await waitFor(() => expect(wrapper.getAttribute("data-value")).toBeDefined(), { timeout: 3000 });
}

/** 读 TDesign Select 当前生效的业务值（外层容器上的 data-value）。 */
export function selectValue(wrapperTestId: string): string {
  return screen.getByTestId(wrapperTestId).getAttribute("data-value") ?? "";
}

/** 读浮层当前可见选项数（用于断言「选项确实按数据渲染出来」）。 */
export function optionCount(wrapperTestId: string): number {
  return Number(screen.getByTestId(wrapperTestId).getAttribute("data-option-count") ?? -1);
}
