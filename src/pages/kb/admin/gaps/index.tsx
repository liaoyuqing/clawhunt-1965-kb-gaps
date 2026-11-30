import { useState } from "react";
import type { Correction, Gap } from "../../../../types";
import { seedCorrections, seedGaps } from "../../../../services/mock/client";
import type { CorrectionFilter, GapFilter } from "../../../../utils/filter-state";
import { GapTab } from "./GapTab";
import { CorrectionTab } from "./CorrectionTab";

export type TabKey = "gap" | "correction";

const EMPTY_GAP_FILTER: GapFilter = { status: "", category: "" };
const EMPTY_CORRECTION_FILTER: CorrectionFilter = { status: "", category: "" };

/**
 * 知识缺口与纠错处理页（/kb/admin/gaps）。
 *
 * 两个页签各自持一份筛选 state，互不影响：在「知识缺口」里筛成「待处理」，
 * 切到「纠错」时它的状态下拉仍是「全部状态」。
 */
export function KbGapsPage() {
  const [tab, setTab] = useState<TabKey>("gap");
  const [gaps, setGaps] = useState<Gap[]>(() => seedGaps());
  const [corrections, setCorrections] = useState<Correction[]>(() => seedCorrections());
  const [gapFilter, setGapFilter] = useState<GapFilter>(EMPTY_GAP_FILTER);
  const [correctionFilter, setCorrectionFilter] = useState<CorrectionFilter>(EMPTY_CORRECTION_FILTER);

  return (
    <main className="kb-page" data-testid="kb-gaps-page" data-active-tab={tab} data-route="/kb/admin/gaps">
      <header className="kb-page__head">
        <div>
          <p className="kb-page__crumb">知识库管理 / 运营工具</p>
          <h1 className="kb-page__title">知识缺口与纠错处理</h1>
          <p className="kb-page__sub">
            把用户反复问但知识库答不好的问题补进来，把答错的回答纠正掉；列表默认按提问次数从高到低排。
          </p>
        </div>
        <dl className="kb-page__stats">
          <div>
            <dt>待处理缺口</dt>
            <dd data-testid="stat-gap-pending">{gaps.filter((gap) => gap.status === "待处理").length}</dd>
          </div>
          <div>
            <dt>待处理纠错</dt>
            <dd data-testid="stat-correction-pending">{corrections.filter((item) => item.status === "待处理").length}</dd>
          </div>
        </dl>
      </header>

      <div className="kb-tabs" role="tablist" aria-label="知识缺口与纠错">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "gap"}
          className={tab === "gap" ? "kb-tabs__item is-active" : "kb-tabs__item"}
          data-testid="tab-gap"
          onClick={() => setTab("gap")}
        >
          知识缺口
          <span className="kb-tabs__count" data-testid="tab-gap-count">
            {gaps.length}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "correction"}
          className={tab === "correction" ? "kb-tabs__item is-active" : "kb-tabs__item"}
          data-testid="tab-correction"
          onClick={() => setTab("correction")}
        >
          纠错
          <span className="kb-tabs__count" data-testid="tab-correction-count">
            {corrections.length}
          </span>
        </button>
      </div>

      {tab === "gap" ? (
        <GapTab gaps={gaps} onChange={setGaps} filter={gapFilter} onFilterChange={setGapFilter} />
      ) : (
        <CorrectionTab
          corrections={corrections}
          onChange={setCorrections}
          filter={correctionFilter}
          onFilterChange={setCorrectionFilter}
        />
      )}
    </main>
  );
}

export default KbGapsPage;
