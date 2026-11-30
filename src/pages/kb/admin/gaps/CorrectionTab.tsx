import { useMemo, useState } from "react";
import type { Correction, CorrectionStatus } from "../../../../types";
import { adoptCorrection, rejectCorrection } from "../../../../services/mock/client";
import { applyCorrectionFilter, uniqueCategories, type CorrectionFilter } from "../../../../utils/filter-state";
import { Filters } from "./Filters";
import { RejectReasonDialog } from "./RejectReasonDialog";

const CORRECTION_STATUSES: CorrectionStatus[] = ["待处理", "已采纳", "已驳回"];
/** 已处理的行不提供操作按钮（提案承诺）。 */
const LOCKED: CorrectionStatus[] = ["已采纳", "已驳回"];
/** 回答快照超过 3 行折叠。 */
const SNAPSHOT_MAX_LINES = 3;

interface CorrectionTabProps {
  corrections: Correction[];
  onChange: (next: Correction[]) => void;
  filter: CorrectionFilter;
  onFilterChange: (next: CorrectionFilter) => void;
  onAction?: (kind: "adopt" | "reject", ok: boolean, detail?: unknown) => void;
}

/** 把被引片段按命中的原文字串切成「普通/高亮」两段，便于 <mark> 渲染。 */
function splitByHighlight(snippet: string, highlight: string): Array<{ text: string; hit: boolean }> {
  if (!highlight) return [{ text: snippet, hit: false }];
  const at = snippet.indexOf(highlight);
  if (at < 0) return [{ text: snippet, hit: false }];
  const parts: Array<{ text: string; hit: boolean }> = [];
  if (at > 0) parts.push({ text: snippet.slice(0, at), hit: false });
  parts.push({ text: highlight, hit: true });
  const rest = snippet.slice(at + highlight.length);
  if (rest) parts.push({ text: rest, hit: false });
  return parts;
}

function Snapshot({ text, id }: { text: string; id: string }) {
  const [open, setOpen] = useState(false);
  const lineCount = text.split("\n").length;
  const collapsible = lineCount > SNAPSHOT_MAX_LINES;
  return (
    <div className="kb-snapshot" data-testid={`correction-snapshot-${id}`} data-lines={lineCount} data-collapsible={collapsible ? "true" : "false"} data-expanded={open ? "true" : "false"}>
      <p className={open || !collapsible ? "kb-snapshot__body" : "kb-snapshot__body is-clamped"}>
        {text}
      </p>
      {collapsible ? (
        <button type="button" className="kb-snapshot__toggle" data-testid={`correction-snapshot-toggle-${id}`} onClick={() => setOpen((v) => !v)}>
          {open ? "收起" : `展开全文（共 ${lineCount} 行）`}
        </button>
      ) : null}
    </div>
  );
}

export function CorrectionTab({ corrections, onChange, filter, onFilterChange, onAction }: CorrectionTabProps) {
  const [rejectTarget, setRejectTarget] = useState<Correction | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState("");

  const categories = useMemo(() => uniqueCategories(corrections), [corrections]);
  const visible = useMemo(() => applyCorrectionFilter(corrections, filter), [corrections, filter]);

  const submitAdopt = async (target: Correction) => {
    setBusy(true);
    try {
      const result = await adoptCorrection({ correctionId: target.id, docId: target.linkedDocId });
      onChange(corrections.map((item) => (item.id === target.id ? { ...item, status: result.status } : item)));
      setFlash(`${target.id} 已采纳`);
      onAction?.("adopt", true, { correctionId: target.id });
    } catch (error) {
      onAction?.("adopt", false, error);
    } finally {
      setBusy(false);
    }
  };

  const submitReject = async (reason: string) => {
    if (!rejectTarget) return;
    const target = rejectTarget;
    setBusy(true);
    try {
      const result = await rejectCorrection({ correctionId: target.id, reason });
      onChange(corrections.map((item) => (item.id === target.id ? { ...item, status: result.status, rejectReason: reason } : item)));
      setFlash(`${target.id} 已驳回`);
      onAction?.("reject", true, { correctionId: target.id, reason });
      setRejectTarget(null);
    } catch (error) {
      onAction?.("reject", false, error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="kb-panel" data-testid="correction-panel" data-visible-count={visible.length} data-total-count={corrections.length}>
      <div className="kb-panel__bar">
        <Filters scope="correction" value={filter} onChange={onFilterChange} categories={categories} statuses={CORRECTION_STATUSES} />
        <p className="kb-panel__hint" data-testid="correction-visible-summary">
          共 {corrections.length} 条，当前显示 {visible.length} 条
        </p>
      </div>

      {flash ? (
        <p className="kb-flash" data-testid="correction-flash" role="status">
          {flash}
        </p>
      ) : null}

      <div className="kb-table-wrap">
        <table className="kb-table" data-testid="correction-table">
          <thead>
            <tr>
              <th>回答快照</th>
              <th>被引原文片段</th>
              <th>纠错内容</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => {
              const locked = LOCKED.indexOf(item.status) >= 0;
              const segments = splitByHighlight(item.quotedSnippet, item.quotedHighlight);
              return (
                <tr key={item.id} data-testid={`correction-row-${item.id}`} data-status={item.status} data-locked={locked ? "true" : "false"}>
                  <td>
                    <span className="kb-cell__id">{item.id}</span>
                    <Snapshot text={item.answerSnapshot} id={item.id} />
                  </td>
                  <td className="kb-quote" data-testid={`correction-quote-${item.id}`}>
                    {segments.map((seg, idx) =>
                      seg.hit ? (
                        <mark key={idx} data-testid={`correction-mark-${item.id}`}>
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      ),
                    )}
                  </td>
                  <td data-testid={`correction-body-${item.id}`}>{item.correction}</td>
                  <td>
                    <span className={`kb-badge kb-badge--${item.status}`} data-testid={`correction-status-${item.id}`}>
                      {item.status}
                    </span>
                    {item.rejectReason ? <span className="kb-cell__reason">驳回：{item.rejectReason}</span> : null}
                  </td>
                  <td>
                    {locked ? (
                      <span className="kb-cell__muted" data-testid={`correction-noaction-${item.id}`}>
                        已处理
                      </span>
                    ) : (
                      <div className="kb-actions">
                        <button type="button" data-testid={`correction-adopt-${item.id}`} disabled={busy} onClick={() => void submitAdopt(item)}>
                          采纳
                        </button>
                        <button type="button" data-testid={`correction-reject-${item.id}`} disabled={busy} onClick={() => setRejectTarget(item)}>
                          驳回
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {visible.length === 0 ? (
        <p className="kb-empty" data-testid="correction-empty">
          当前筛选条件下没有纠错
        </p>
      ) : null}

      {rejectTarget ? (
        <RejectReasonDialog
          correctionId={rejectTarget.id}
          onCancel={() => setRejectTarget(null)}
          onConfirm={(reason) => void submitReject(reason)}
        />
      ) : null}
    </section>
  );
}
