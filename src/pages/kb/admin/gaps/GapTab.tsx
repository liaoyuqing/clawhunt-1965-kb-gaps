import { useMemo, useState } from "react";
import { Button, Table, Tag } from "tdesign-react";
import type { PrimaryTableCol } from "tdesign-react";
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

const STATUS_THEME: Record<GapStatus, "default" | "warning" | "success" | "primary"> = {
  待处理: "warning",
  已指派: "primary",
  已解决: "success",
  不处理: "default",
};

/**
 * 知识缺口表：TDesign Table + Tag + Button。
 *
 * 业务规则与上一版一致（排序、筛选、终态锁定、三个动作都要过校验），
 * 只是渲染换成了 TDesign 组件。行级证据锚点（data-testid / data-status / data-count /
 * data-locked / data-order）通过 Table 的 rowAttributes 挂到真实 <tr> 上，
 * 所以「读真实 DOM 行顺序」的断言依然成立，不是读数组。
 */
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

  const columns: PrimaryTableCol<Gap>[] = [
    {
      colKey: "question",
      title: "问题",
      width: 300,
      cell: ({ row }) => (
        <div className="kb-cell">
          <span className="kb-cell__id">{row.id}</span>
          <span className="kb-cell__main">{row.question}</span>
          <span className="kb-cell__tag">{row.category}</span>
        </div>
      ),
    },
    { colKey: "sampleAsk", title: "示例提问", ellipsis: true, cell: ({ row }) => <span className="kb-cell__muted">{row.sampleAsk}</span> },
    {
      colKey: "count",
      title: "次数 ↓",
      width: 96,
      align: "right",
      cell: ({ row }) => (
        <span data-testid={`gap-count-${row.id}`} className="kb-num">
          {row.count}
        </span>
      ),
    },
    { colKey: "lastAskedAt", title: "最近提问时间", width: 150, cell: ({ row }) => <span className="kb-cell__muted">{row.lastAskedAt}</span> },
    {
      colKey: "status",
      title: "状态",
      width: 190,
      cell: ({ row }) => (
        <div className="kb-cell">
          <span data-testid={`gap-status-${row.id}`}>
            <Tag theme={STATUS_THEME[row.status]} variant="light" size="small">
              {row.status}
            </Tag>
          </span>
          {row.dismissReason ? <span className="kb-cell__reason">{row.dismissReason}</span> : null}
        </div>
      ),
    },
    {
      colKey: "owner",
      title: "负责人",
      width: 110,
      cell: ({ row }) => <span data-testid={`gap-owner-${row.id}`}>{ownerNameOf(row)}</span>,
    },
    {
      colKey: "actions",
      title: "操作",
      width: 260,
      cell: ({ row }) => {
        const locked = LOCKED.indexOf(row.status) >= 0;
        if (locked) {
          return (
            <span className="kb-cell__muted" data-testid={`gap-noaction-${row.id}`}>
              已处理
            </span>
          );
        }
        return (
          <div className="kb-actions">
            <Button
              tag="button"
              size="small"
              theme="primary"
              variant="text"
              disabled={busy}
              data-testid={`gap-assign-${row.id}`}
              onClick={() => setDialog({ kind: "assign", gap: row })}
            >
              指派
            </Button>
            <Button
              tag="button"
              size="small"
              theme="success"
              variant="text"
              disabled={busy}
              data-testid={`gap-resolve-${row.id}`}
              onClick={() => setDialog({ kind: "resolve", gap: row })}
            >
              标记已解决
            </Button>
            <Button
              tag="button"
              size="small"
              theme="default"
              variant="text"
              disabled={busy}
              data-testid={`gap-dismiss-${row.id}`}
              onClick={() => setDialog({ kind: "dismiss", gap: row })}
            >
              不处理
            </Button>
          </div>
        );
      },
    },
  ];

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

      <div className="kb-table-wrap" data-testid="gap-table">
        <Table
          rowKey="id"
          data={visible}
          columns={columns}
          stripe
          hover
          tableLayout="auto"
          empty={<p className="kb-empty" data-testid="gap-empty">当前筛选条件下没有知识缺口</p>}
          rowAttributes={({ row, rowIndex }) => {
            const locked = LOCKED.indexOf(row.status) >= 0;
            return {
              "data-testid": `gap-row-${row.id}`,
              "data-status": row.status,
              "data-count": String(row.count),
              "data-locked": locked ? "true" : "false",
              "data-order": String(rowIndex),
            } as Record<string, string>;
          }}
        />
      </div>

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
