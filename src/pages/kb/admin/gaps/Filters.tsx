import { Button } from "tdesign-react";
import type { GapFilter, CorrectionFilter } from "../../../../utils/filter-state";
import { FieldSelect } from "../../../../components/FieldSelect";

interface BaseProps {
  categories: string[];
  statuses: string[];
  disabled?: boolean;
}

interface GapFilterProps extends BaseProps {
  value: GapFilter;
  onChange: (next: GapFilter) => void;
  scope: "gap";
}

interface CorrectionFilterProps extends BaseProps {
  value: CorrectionFilter;
  onChange: (next: CorrectionFilter) => void;
  scope: "correction";
}

export type FiltersProps = GapFilterProps | CorrectionFilterProps;

const ALL_STATUS = "";
const ALL_CATEGORY = "";

/**
 * 状态 + 类别两个下拉（TDesign Select）。两个页签各持一份 state（由父组件分开存放），
 * 所以在一个页签里筛掉的行不会影响另一个页签的行数。
 *
 * 当前值既写在外层容器的 data-value 上（测试与证据脚本读它），
 * 也交给 TDesign Select 渲染成可视文本，两者同源、不会漂移。
 */
export function Filters(props: FiltersProps) {
  const { categories, statuses, disabled } = props;
  const prefix = props.scope;
  const status = props.value.status;
  const category = props.value.category;
  const patch = (next: { status?: string; category?: string }) => {
    const merged = { status, category, ...next };
    props.onChange(merged);
  };

  const statusOptions = [{ label: "全部状态", value: ALL_STATUS }, ...statuses.map((item) => ({ label: item, value: item }))];
  const categoryOptions = [{ label: "全部类别", value: ALL_CATEGORY }, ...categories.map((item) => ({ label: item, value: item }))];

  return (
    <div className="kb-filters" data-testid={`filters-${prefix}`} data-status={status || "all"} data-category={category || "all"}>
      <label className="kb-filters__item">
        <span className="kb-filters__label">状态</span>
        <FieldSelect
          testId={`filter-status-${prefix}`}
          ariaLabel="按状态筛选"
          placeholder="全部状态"
          value={status}
          options={statusOptions}
          disabled={disabled}
          onChange={(next) => patch({ status: next })}
        />
      </label>
      <label className="kb-filters__item">
        <span className="kb-filters__label">类别</span>
        <FieldSelect
          testId={`filter-category-${prefix}`}
          ariaLabel="按类别筛选"
          placeholder="全部类别"
          value={category}
          options={categoryOptions}
          disabled={disabled}
          onChange={(next) => patch({ category: next })}
        />
      </label>
      {status || category ? (
        <Button
          tag="button"
          theme="default"
          variant="text"
          size="small"
          className="kb-filters__reset"
          data-testid={`filter-reset-${prefix}`}
          onClick={() => props.onChange({ status: "", category: "" })}
        >
          清除筛选
        </Button>
      ) : null}
    </div>
  );
}
