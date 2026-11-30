/**
 * 证据采集探针（只在 evidence 构建模式下启用）。
 *
 * 生产构建里绝不挂任何 window 钩子：把模块级可变对象（调用计数、最近一次请求体）的引用
 * 长期挂在 window 上，既是内存泄漏面，也是数据面。因此这里做两件事：
 *   1. 开关由构建模式决定（`vite build --mode evidence` 才会是 true）；默认生产构建
 *      PROBE_ENABLED === false，publishProbe 直接返回，window 上一个键都不加；
 *   2. 即使启用，写进去的也只是**白名单字段的副本**（计数器浅拷贝、请求体逐字段拷贝、数组再切一份），
 *      绝不让 window 持有模块内那个可变对象的引用。
 *
 * 为了让单测可注入，enabled 允许作为第三个参数传入（默认取 PROBE_ENABLED）；
 * 源码里不读 process.env，避免运行期被环境变量改写行为。
 */

export const PROBE_ENABLED: boolean = import.meta.env.MODE === "evidence";

export type ProbeBucket = "dismiss" | "resolve" | "assign" | "reject";

/**
 * 计数器形状（与 client.ts 的 CallCounter 同一个）。放在探针模块里是为了让探针
 * 只依赖类型、不反向 import client.ts，避免模块环。
 */
export interface ProbeCounters {
  dismissGap: number;
  resolveGap: number;
  assignGap: number;
  searchDocs: number;
  rejectCorrection: number;
  adoptCorrection: number;
}

/** 最近一次请求体，四个写接口各一个桶。 */
export type ProbePayloadMap = Record<ProbeBucket, Record<string, unknown> | null>;

/** window.__kbProbe 的形状：只有快照，没有任何 live 引用。 */
export interface ProbeSnapshot {
  calls: Record<string, number>;
  lastPayload: Record<string, Record<string, unknown> | null>;
}

/** 每个写接口允许对外暴露的字段；不在表里的字段一律不拷。 */
export const PAYLOAD_WHITELIST: Record<ProbeBucket, readonly string[]> = {
  dismiss: ["gap_id", "dismiss_reason"],
  resolve: ["gap_id", "linked_doc_id"],
  assign: ["gap_id", "owner_id"],
  reject: ["correction_id", "reject_reason"],
};

const BUCKETS: readonly ProbeBucket[] = ["dismiss", "resolve", "assign", "reject"];

function pickBucket(bucket: ProbeBucket, value: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!value) return null;
  const picked: Record<string, unknown> = {};
  for (const key of PAYLOAD_WHITELIST[bucket]) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
    const field = value[key];
    picked[key] = Array.isArray(field) ? field.slice() : field;
  }
  return picked;
}

/**
 * 把「计数 + 白名单请求体」的**快照**写到 window.__kbProbe。
 * enabled 为 false（生产构建）时是空操作，连 window 都不碰。
 */
export function publishProbe(
  calls: ProbeCounters,
  lastPayload: ProbePayloadMap,
  enabled: boolean = PROBE_ENABLED,
): void {
  if (!enabled || typeof window === "undefined") return;
  const snapshot: ProbeSnapshot = {
    calls: { ...calls },
    lastPayload: BUCKETS.reduce<Record<string, Record<string, unknown> | null>>((acc, bucket) => {
      acc[bucket] = pickBucket(bucket, lastPayload[bucket]);
      return acc;
    }, {}),
  };
  (window as unknown as { __kbProbe?: ProbeSnapshot }).__kbProbe = snapshot;
}