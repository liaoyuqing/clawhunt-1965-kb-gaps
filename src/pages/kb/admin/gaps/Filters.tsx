import type { GapFilter, CorrectionFilter } from "../../../../utils/filter-state";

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

/**
 * 状态 + 类别两个下拉。两个页签各持一份 state（由父组件分开存放），
 * 所以在一个页签里筛掉的行不会影响另一个页签的行数。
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

  return (
    <div className="kb-filters" data-testid={`filters-${prefix}`} data-status={status || "all"} data-category={category || "all"}>
      <label className="kb-filters__item">
        <span className="kb-filters__label">状态</span>
        <select
          aria-label="按状态筛选"
          data-testid={`filter-status-${prefix}`}
          value={status}
          disabled={disabled}
          onChange={(event) => patch({ status: event.target.value })}
        >
          <option value="">全部状态</option>
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="kb-filters__item">
        <span className="kb-filters__label">类别</span>
        <select
          aria-label="按类别筛选"
          data-testid={`filter-category-${prefix}`}
          value={category}
          disabled={disabled}
          onChange={(event) => patch({ category: event.target.value })}
        >
          <option value="">全部类别</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      {status || category ? (
        <button
          type="button"
          className="kb-filters__reset"
          data-testid={`filter-reset-${prefix}`}
          onClick={() => props.onChange({ status: "", category: "" })}
        >
          清除筛选
        </button>
      ) : null}
    </div>
  );
}
