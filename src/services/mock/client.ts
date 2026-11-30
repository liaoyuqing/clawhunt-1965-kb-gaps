import gapsSeed from "./gaps.json";
import correctionsSeed from "./corrections.json";
import docsSeed from "./docs-search.json";
import type { Correction, CorrectionStatus, DocHit, Gap, GapStatus, Member, Paged } from "../../types";
import { validateDismissReason, validateRejectReason, validateResolveDocs } from "../../utils/validators";
import { PROBE_ENABLED, publishProbe, type ProbeCounters } from "./probe";

/**
 * mock 接口层。真实后端未就绪（依赖 S2-WB），这里按真实形状返回 Promise + 分页壳，
 * 并额外暴露一份调用计数：测试用它证明「被拦住时确实一次请求都没发出去」。
 *
 * 计数放在模块级对象里而不是导出的 let，是为了让测试能重置又不破坏 tree-shaking。
 */

export type CallCounter = ProbeCounters;

export const calls: CallCounter = {
  dismissGap: 0,
  resolveGap: 0,
  assignGap: 0,
  searchDocs: 0,
  rejectCorrection: 0,
  adoptCorrection: 0,
};

/** 最近一次请求体，供测试断言「提交时确实带上了 linked_doc_id 等字段」。 */
export const lastPayload: {
  dismiss: Record<string, unknown> | null;
  resolve: Record<string, unknown> | null;
  assign: Record<string, unknown> | null;
  reject: Record<string, unknown> | null;
} = { dismiss: null, resolve: null, assign: null, reject: null };

/**
 * 生产构建里 PROBE_ENABLED 是编译期常量 false（"production" === "evidence"），
 * 于是这里的 return 会被摇掉、对 publishProbe 的引用随之消失，整个探针模块不进包；
 * evidence 构建里它是 true，每次写完计数都发布一次快照。
 */
function publishProbeIfEnabled(): void {
  if (!PROBE_ENABLED) return;
  publishProbe(calls, lastPayload);
}

export function resetCalls(): void {
  calls.dismissGap = 0;
  lastPayload.dismiss = null;
  lastPayload.resolve = null;
  lastPayload.assign = null;
  lastPayload.reject = null;
  calls.resolveGap = 0;
  calls.assignGap = 0;
  calls.searchDocs = 0;
  calls.rejectCorrection = 0;
  calls.adoptCorrection = 0;
  publishProbeIfEnabled();
}

/**
 * 证据采集：把「计数 + 白名单请求体」的快照发布到 window.__kbProbe。
 * 注意这里发布的是快照副本，不是模块内 calls / lastPayload 的引用；
 * 且只有在 evidence 构建模式（vite build --mode evidence）下才生效，
 * 默认生产构建 PROBE_ENABLED === false，本调用是空操作，window 上不会多出任何键。
 *
 * 模块加载时先发布一次全零快照，让验收脚本能在首次交互之前就断言「调用次数为 0」。
 */
publishProbeIfEnabled();

export class MockApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "MockApiError";
  }
}

/** 每次调用都取一份深拷贝，避免测试之间共享引用。 */
export function seedGaps(): Gap[] {
  return JSON.parse(JSON.stringify(gapsSeed)) as Gap[];
}

export function seedCorrections(): Correction[] {
  return JSON.parse(JSON.stringify(correctionsSeed)) as Correction[];
}

const DOCS = docsSeed as DocHit[];

export const MEMBERS: Member[] = [
  { id: "M-118", name: "闻澈", role: "知识库运营" },
  { id: "M-203", name: "岑雨", role: "会员运营" },
  { id: "M-247", name: "陆知行", role: "场地运营" },
  { id: "M-311", name: "苏晚", role: "财务共享" },
];

export interface DismissPayload {
  gapId: string;
  reason: string;
}

export interface ResolvePayload {
  gapId: string;
  docIds: string[];
  note?: string;
}

export interface AssignPayload {
  gapId: string;
  ownerId: string;
}

/**
 * AC2 的服务端闸门：即使 UI 层被绕过，这里也会在计数之后立刻抛错。
 * 顺序很关键 —— 先计数再校验，测试才能观察到「调用次数为 0」与「调用次数为 1 但抛错」的区别。
 */
export async function dismissGap(payload: DismissPayload): Promise<{ id: string; status: GapStatus; reason: string }> {
  calls.dismissGap += 1;
  lastPayload.dismiss = { gap_id: payload.gapId, dismiss_reason: payload.reason };
  publishProbeIfEnabled();
  const checked = validateDismissReason(payload.reason);
  if (!checked.ok) {
    throw new MockApiError("REASON_REQUIRED", checked.error);
  }
  return { id: payload.gapId, status: "不处理", reason: checked.value as string };
}

/** AC3 的服务端闸门：没有文档 id 直接 422。 */
export async function resolveGap(payload: ResolvePayload): Promise<{ id: string; status: GapStatus; docIds: string[] }> {
  calls.resolveGap += 1;
  lastPayload.resolve = { gap_id: payload.gapId, linked_doc_id: payload.docIds };
  publishProbeIfEnabled();
  const checked = validateResolveDocs(payload.docIds);
  if (!checked.ok) {
    throw new MockApiError("DOC_REQUIRED", checked.error);
  }
  return { id: payload.gapId, status: "已解决", docIds: checked.value as string[] };
}

export async function assignGap(payload: AssignPayload): Promise<{ id: string; ownerId: string }> {
  calls.assignGap += 1;
  lastPayload.assign = { gap_id: payload.gapId, owner_id: payload.ownerId };
  publishProbeIfEnabled();
  if (!payload.ownerId) {
    throw new MockApiError("OWNER_REQUIRED", "请选择负责人");
  }
  return { id: payload.gapId, ownerId: payload.ownerId };
}

export async function rejectCorrection(payload: { correctionId: string; reason: string }): Promise<{ id: string; status: CorrectionStatus }> {
  calls.rejectCorrection += 1;
  lastPayload.reject = { correction_id: payload.correctionId, reject_reason: payload.reason };
  publishProbeIfEnabled();
  const checked = validateRejectReason(payload.reason);
  if (!checked.ok) {
    throw new MockApiError("REASON_REQUIRED", checked.error);
  }
  return { id: payload.correctionId, status: "已驳回" };
}

export async function adoptCorrection(payload: { correctionId: string; docId: string | null }): Promise<{ id: string; status: CorrectionStatus; docId: string | null }> {
  calls.adoptCorrection += 1;
  publishProbeIfEnabled();
  return { id: payload.correctionId, status: "已采纳", docId: payload.docId };
}

/** 文档搜索：按标题/空间/类型做子串匹配，结果仍带分页壳。 */
export async function searchDocs(query: string, page = 1, pageSize = 5): Promise<Paged<DocHit>> {
  calls.searchDocs += 1;
  publishProbeIfEnabled();
  const q = (query ?? "").trim();
  const hit = q.length === 0 ? DOCS : DOCS.filter((doc) => [doc.title, doc.space, doc.docType].some((field) => field.indexOf(q) >= 0));
  const start = (page - 1) * pageSize;
  return { items: hit.slice(start, start + pageSize), total: hit.length, page, pageSize };
}

/** 供测试直接读数据集，不必经过组件。 */
export function allDocs(): DocHit[] {
  return DOCS;
}