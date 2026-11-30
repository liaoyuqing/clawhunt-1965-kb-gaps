import { useMemo, useState } from "react";
import type { Gap, GapStatus, Member } from "../../../../types";
import { MEMBERS, assignGap, dismissGap, resolveGap } from "../../../../services/mock/client";
import { sortByCountDesc } from "../../../../utils/sort-by-count";
import { applyGapFilter, uniqueCategories, type GapFilter } from "../../../../utils/filter-state";
import { Filters } from "./Filters";
import { AssignDialog } from "./AssignDialog";
import { ResolveDialog } from "./ResolveDialog";
import { DismissDialog } from "./DismissDialog";

const GAP_STATUSES: GapStatus[] = ["待处理", "已指派", "已解决", "不处理"];
/** 已处理的行不再提供任何操作按钮（提案承诺）。 */
const LOCKED: GapStatus[] = ["已解决", "不处理"];

interface GapTabProps {
  gaps: Gap[];
  onChange: (next: Gap[]) => void;
  filter: GapFilter;
  onFilterChange: (next: GapFilter) => void;
  /** 供测试与页面同步观察接口调用次数；默认直接读 mock client 的 calls。 */
  onAction?: (kind: "assign" | "resolve" | "dismiss", ok: boolean, detail?: unknown) => void;
}

type DialogState =
  | { kind: "none" }
  | { kind: "assign"; gap: Gap }
  | { kind: "resolve"; gap: Gap }
  | { kind: "dismiss"; gap: Gap };

export function GapTab({ gaps, onChange, filter, onFilterChange, onAction }: GapTabProps) {
  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string>("");

  const categories = useMemo(() => uniqueCategories(gaps), [gaps]);
  const visible = useMemo(() => sortByCountDesc(applyGapFilter(gaps, filter)), [gaps, filter]);

  const ownerNameOf = (gap: Gap): string => {
    if (gap.ownerName) return gap.ownerName;
    if (!gap.ownerId) return "—";
    const hit: Member | undefined = MEMBERS.find((member) => member.id === gap.ownerId);
    return hit ? hit.name : gap.ownerId;
  };

  const close = () => setDialog({ kind: "none" });

  const submitAssign = async (ownerId: string) => {
    if (dialog.kind !== "assign") return;
    const target = dialog.gap;
    setBusy(true);
    try {
      await assignGap({ gapId: target.id, ownerId });
      const member = MEMBERS.find((item) => item.id === ownerId);
      onChange(
        gaps.map((gap) =>
          gap.id === target.id ? { ...gap, status: "已指派" as GapStatus, ownerId, ownerName: member ? member.name : ownerId } : gap,
        ),
      );
      setFlash(`已将 ${target.id} 指派给 ${member ? member.name : ownerId}`);
      onAction?.("assign", true, { gapId: target.id, ownerId });
      close();
    } catch (error) {
      onAction?.("assign", false, error);
    } finally {
      setBusy(false);
    }
  };

  const submitResolve = async (docIds: string[]) => {
    if (dialog.kind !== "resolve") return;
    const target = dialog.gap;
    setBusy(true);
    try {
      const result = await resolveGap({ gapId: target.id, docIds });
      onChange(
        gaps.map((gap) =>
          gap.id === target.id ? { ...gap, status: "已解决" as GapStatus, linkedDocIds: result.docIds } : gap,
        ),
      );
      setFlash(`${target.id} 已标记解决，关联 ${result.docIds.length} 篇文档`);
      onAction?.("resolve", true, { gapId: target.id, docIds: result.docIds });
      close();
    } catch (error) {
      onAction?.("resolve", false, error);
    } finally {
      setBusy(false);
    }
  };

  const submitDismiss = async (reason: string) => {
    if (dialog.kind !== "dismiss") return;
    const target = dialog.gap;
    setBusy(true);
    try {
      const result = await dismissGap({ gapId: target.id, reason });
      onChange(
        gaps.map((gap) =>
          gap.id === target.id ? { ...gap, status: "不处理" as GapStatus, dismissReason: result.reason } : gap,
        ),
      );
      setFlash(`${target.id} 已标记不处理`);
      onAction?.("dismiss", true, { gapId: target.id, reason: result.reason });
      close();
    } catch (error) {
      onAction?.("dismiss", false, error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="kb-panel" data-testid="gap-panel" data-visible-count={visible.length} data-total-count={gaps.length}>
      <div className="kb-panel__bar">
        <Filters scope="gap" value={filter} onChange={onFilterChange} categories={categories} statuses={GAP_STATUSES} />
        <p className="kb-panel__hint" data-testid="gap-visible-summary">
          共 {gaps.length} 条，当前显示 {visible.length} 条；默认按次数从高到低
        </p>
      </div>

      {flash ? (
        <p className="kb-flash" data-testid="gap-flash" role="status">
          {flash}
        </p>
      ) : null}

      <div className="kb-table-wrap">
        <table className="kb-table" data-testid="gap-table">
          <thead>
            <tr>
              <th>问题</th>
              <th>示例提问</th>
              <th className="kb-num" data-testid="gap-th-count">次数 ↓</th>
              <th>最近提问时间</th>
              <th>状态</th>
              <th>负责人</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((gap, index) => {
              const locked = LOCKED.indexOf(gap.status) >= 0;
              return (
                <tr key={gap.id} data-testid={`gap-row-${gap.id}`} data-status={gap.status} data-count={gap.count} data-locked={locked ? "true" : "false"} data-order={index}>
                  <td>
                    <span className="kb-cell__id">{gap.id}</span>
                    <span className="kb-cell__main">{gap.question}</span>
                    <span className="kb-cell__tag">{gap.category}</span>
                  </td>
                  <td className="kb-cell__muted">{gap.sampleAsk}</td>
                  <td className="kb-num" data-testid={`gap-count-${gap.id}`}>
                    {gap.count}
                  </td>
                  <td className="kb-cell__muted">{gap.lastAskedAt}</td>
                  <td>
                    <span className={`kb-badge kb-badge--${gap.status}`} data-testid={`gap-status-${gap.id}`}>
                      {gap.status}
                    </span>
                    {gap.dismissReason ? <span className="kb-cell__reason">{gap.dismissReason}</span> : null}
                  </td>
                  <td data-testid={`gap-owner-${gap.id}`}>{ownerNameOf(gap)}</td>
                  <td>
                    {locked ? (
                      <span className="kb-cell__muted" data-testid={`gap-noaction-${gap.id}`}>
                        已处理
                      </span>
                    ) : (
                      <div className="kb-actions">
                        <button type="button" data-testid={`gap-assign-${gap.id}`} disabled={busy} onClick={() => setDialog({ kind: "assign", gap })}>
                          指派
                        </button>
                        <button type="button" data-testid={`gap-resolve-${gap.id}`} disabled={busy} onClick={() => setDialog({ kind: "resolve", gap })}>
                          标记已解决
                        </button>
                        <button type="button" data-testid={`gap-dismiss-${gap.id}`} disabled={busy} onClick={() => setDialog({ kind: "dismiss", gap })}>
                          不处理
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
        <p className="kb-empty" data-testid="gap-empty">
          当前筛选条件下没有知识缺口
        </p>
      ) : null}

      {dialog.kind === "assign" ? (
        <AssignDialog gapId={dialog.gap.id} gapQuestion={dialog.gap.question} onCancel={close} onConfirm={(ownerId) => void submitAssign(ownerId)} />
      ) : null}
      {dialog.kind === "resolve" ? (
        <ResolveDialog gapId={dialog.gap.id} gapQuestion={dialog.gap.question} onCancel={close} onConfirm={(docIds) => void submitResolve(docIds)} />
      ) : null}
      {dialog.kind === "dismiss" ? (
        <DismissDialog gapId={dialog.gap.id} gapQuestion={dialog.gap.question} onCancel={close} onConfirm={(reason) => void submitDismiss(reason)} />
      ) : null}
    </section>
  );
}
