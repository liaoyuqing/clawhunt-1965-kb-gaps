import { useState } from "react";
import { Tabs } from "tdesign-react";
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
 * 两个页签（TDesign Tabs）各自持一份筛选 state，互不影响：在「知识缺口」里筛成
 * 「待处理」，切到「纠错」时它的状态下拉仍是「全部状态」。
 *
 * 页签标题里的计数既是可视信息（TDesign 支持在 label 里放任意节点），
 * 也是证据锚点（data-testid=tab-gap-count / tab-correction-count）。
 */
export function KbGapsPage() {
  const [tab, setTab] = useState<TabKey>("gap");
  const [gaps, setGaps] = useState<Gap[]>(() => seedGaps());
  const [corrections, setCorrections] = useState<Correction[]>(() => seedCorrections());
  const [gapFilter, setGapFilter] = useState<GapFilter>(EMPTY_GAP_FILTER);
  const [correctionFilter, setCorrectionFilter] = useState<CorrectionFilter>(EMPTY_CORRECTION_FILTER);

  return (
    <main className="kb-page" data-testid="kb-gaps-page" data-active-tab={tab} data-route="/kb/admin/gaps" data-ui-kit="tdesign-react">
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

      <Tabs
        className="kb-tabs"
        value={tab}
        onChange={(key) => setTab(String(key) as TabKey)}
        theme="card"
        size="large"
        data-testid="kb-tabs"
      >
        <Tabs.TabPanel
          value="gap"
          label={
            <span data-testid="tab-gap">
              知识缺口
              <span className="kb-tabs__count" data-testid="tab-gap-count">
                {gaps.length}
              </span>
            </span>
          }
        >
          <GapTab gaps={gaps} onChange={setGaps} filter={gapFilter} onFilterChange={setGapFilter} />
        </Tabs.TabPanel>
        <Tabs.TabPanel
          value="correction"
          label={
            <span data-testid="tab-correction">
              纠错
              <span className="kb-tabs__count" data-testid="tab-correction-count">
                {corrections.length}
              </span>
            </span>
          }
        >
          <CorrectionTab
            corrections={corrections}
            onChange={setCorrections}
            filter={correctionFilter}
            onFilterChange={setCorrectionFilter}
          />
        </Tabs.TabPanel>
      </Tabs>
    </main>
  );
}

export default KbGapsPage;
