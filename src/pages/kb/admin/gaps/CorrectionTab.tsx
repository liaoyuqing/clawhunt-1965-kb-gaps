import { useMemo, useState } from "react";
import { Button, Table, Tag } from "tdesign-react";
import type { PrimaryTableCol } from "tdesign-react";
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

const STATUS_THEME: Record<CorrectionStatus, "default" | "warning" | "success" | "danger"> = {
  待处理: "warning",
  已采纳: "success",
  已驳回: "danger",
};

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
    <div
      className="kb-snapshot"
      data-testid={`correction-snapshot-${id}`}
      data-lines={lineCount}
      data-collapsible={collapsible ? "true" : "false"}
      data-expanded={open ? "true" : "false"}
    >
      <p className={open || !collapsible ? "kb-snapshot__body" : "kb-snapshot__body is-clamped"}>{text}</p>
      {collapsible ? (
        <Button
          tag="button"
          theme="primary"
          variant="text"
          size="small"
          className="kb-snapshot__toggle"
          data-testid={`correction-snapshot-toggle-${id}`}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "收起" : `展开全文（共 ${lineCount} 行）`}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * 纠错表：TDesign Table + Tag + Button。
 * 业务规则不变（高亮、快照折叠、采纳/驳回、驳回原因必填），只换渲染层。
 */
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

  const columns: PrimaryTableCol<Correction>[] = [
    {
      colKey: "answerSnapshot",
      title: "回答快照",
      width: 340,
      cell: ({ row }) => (
        <div className="kb-cell">
          <span className="kb-cell__id">{row.id}</span>
          <Snapshot text={row.answerSnapshot} id={row.id} />
        </div>
      ),
    },
    {
      colKey: "quotedSnippet",
      title: "被引原文片段",
      width: 280,
      cell: ({ row }) => {
        const segments = splitByHighlight(row.quotedSnippet, row.quotedHighlight);
        return (
          <span className="kb-quote" data-testid={`correction-quote-${row.id}`}>
            {segments.map((seg, idx) =>
              seg.hit ? (
                <mark key={idx} data-testid={`correction-mark-${row.id}`}>
                  {seg.text}
                </mark>
              ) : (
                <span key={idx}>{seg.text}</span>
              ),
            )}
          </span>
        );
      },
    },
    { colKey: "correction", title: "纠错内容", ellipsis: true, cell: ({ row }) => <span data-testid={`correction-body-${row.id}`}>{row.correction}</span> },
    {
      colKey: "status",
      title: "状态",
      width: 200,
      cell: ({ row }) => (
        <div className="kb-cell">
          <span data-testid={`correction-status-${row.id}`}>
            <Tag theme={STATUS_THEME[row.status]} variant="light" size="small">
              {row.status}
            </Tag>
          </span>
          {row.rejectReason ? <span className="kb-cell__reason">驳回：{row.rejectReason}</span> : null}
        </div>
      ),
    },
    {
      colKey: "actions",
      title: "操作",
      width: 170,
      cell: ({ row }) => {
        const locked = LOCKED.indexOf(row.status) >= 0;
        if (locked) {
          return (
            <span className="kb-cell__muted" data-testid={`correction-noaction-${row.id}`}>
              已处理
            </span>
          );
        }
        return (
          <div className="kb-actions">
            <Button
              tag="button"
              theme="success"
              variant="text"
              size="small"
              disabled={busy}
              data-testid={`correction-adopt-${row.id}`}
              onClick={() => void submitAdopt(row)}
            >
              采纳
            </Button>
            <Button
              tag="button"
              theme="danger"
              variant="text"
              size="small"
              disabled={busy}
              data-testid={`correction-reject-${row.id}`}
              onClick={() => setRejectTarget(row)}
            >
              驳回
            </Button>
          </div>
        );
      },
    },
  ];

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

      <div className="kb-table-wrap" data-testid="correction-table">
        <Table
          rowKey="id"
          data={visible}
          columns={columns}
          stripe
          hover
          tableLayout="auto"
          empty={<p className="kb-empty" data-testid="correction-empty">当前筛选条件下没有纠错</p>}
          rowAttributes={({ row }) => {
            const locked = LOCKED.indexOf(row.status) >= 0;
            return {
              "data-testid": `correction-row-${row.id}`,
              "data-status": row.status,
              "data-locked": locked ? "true" : "false",
            } as Record<string, string>;
          }}
        />
      </div>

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
