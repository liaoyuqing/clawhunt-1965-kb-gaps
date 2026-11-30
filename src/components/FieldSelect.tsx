import type { ReactNode } from "react";
import { Select } from "tdesign-react";

export interface FieldSelectOption {
  label: string;
  value: string;
}

interface FieldSelectProps {
  /** 测试与证据脚本读取的稳定锚点，挂在外层容器上。 */
  testId: string;
  value: string;
  options: FieldSelectOption[];
  placeholder: string;
  ariaLabel: string;
  disabled?: boolean;
  width?: number;
  onChange: (next: string) => void;
  /** 额外渲染在控件右侧（例如「清除筛选」按钮）。 */
  suffix?: ReactNode;
}

/**
 * TDesign Select 的薄封装。
 *
 * 为什么要包一层：TDesign 的 Select 把 DOM 渲染成「外层 div + 只读 input + 浮层选项」，
 * 不在根节点透传 data-testid（实测给 Select 传 data-testid 会被丢掉，只有 inputProps
 * 能透传到内层 .t-input__wrap）。为了让测试与证据脚本有稳定选择器、并能直接读到
 * 「当前选中值」这一业务事实，这里：
 *   1) 外层容器带 data-testid / data-value / data-option-count；
 *   2) 真实交互仍由 TDesign Select 承担（点开浮层 → 点选项），断言不改业务规则。
 */
export function FieldSelect({ testId, value, options, placeholder, ariaLabel, disabled, width, onChange, suffix }: FieldSelectProps) {
  return (
    <div
      className="kb-field-select"
      data-testid={testId}
      data-value={value}
      data-option-count={options.length}
      data-disabled={disabled ? "true" : "false"}
    >
      <Select
        value={value}
        options={options}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        style={{ width: width ? width + "px" : "180px" }}
        onChange={(next) => onChange(typeof next === "string" ? next : String(next ?? ""))}
      />
      {suffix}
    </div>
  );
}
