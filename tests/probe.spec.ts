/**
 * probe 快照机制的三条硬约束：
 *   a) 生产构建（enabled=false）下 window 上什么都不写；
 *   b) 写进去的是副本 —— 之后改模块内 calls / lastPayload，window 上的快照不变；
 *   c) 白名单之外的字段绝不外泄。
 * 这里通过第三个参数注入 enabled，源码不读 process.env，测试也不改环境变量。
 */
import { describe, expect, it } from "vitest";
import { PAYLOAD_WHITELIST, PROBE_ENABLED, publishProbe, type ProbePayloadMap } from "../src/services/mock/probe";

const counters = () => ({ dismissGap: 0, resolveGap: 0, assignGap: 0, searchDocs: 0, rejectCorrection: 0, adoptCorrection: 0 });
const emptyPayloads = (): ProbePayloadMap => ({ dismiss: null, resolve: null, assign: null, reject: null });
const probeOf = () => (window as unknown as { __kbProbe?: unknown }).__kbProbe;

describe("probe snapshot", () => {
  it("生产构建下 publishProbe 不写 window（enabled=false）", () => {
    delete (window as unknown as { __kbProbe?: unknown }).__kbProbe;
    const calls = counters();
    const payloads = emptyPayloads();
    publishProbe(calls, payloads, false);
    expect(probeOf()).toBeUndefined();
    expect(Object.keys(window).filter((k) => k.startsWith("__kb"))).toEqual([]);
  });

  it("默认开关在生产/测试模式下为 false（只有 evidence 构建才为 true）", () => {
    expect(PROBE_ENABLED).toBe(false);
  });

  it("发布的是快照副本：改原对象不影响 window 上的值", () => {
    const calls = counters();
    const payloads = emptyPayloads();
    calls.dismissGap = 1;
    payloads.dismiss = { gap_id: "GAP-1001", dismiss_reason: "会员按单处理" };
    publishProbe(calls, payloads, true);
    const first = JSON.parse(JSON.stringify(probeOf()));

    calls.dismissGap = 99;
    calls.searchDocs = 7;
    payloads.dismiss = { gap_id: "GAP-9999", dismiss_reason: "被改写" };
    const second = JSON.parse(JSON.stringify(probeOf()));

    expect(second.calls.dismissGap).toBe(1);
    expect(second.calls.searchDocs).toBe(0);
    expect(second.lastPayload.dismiss.gap_id).toBe("GAP-1001");
    expect(second.lastPayload.dismiss.dismiss_reason).toBe("会员按单处理");
    expect(second).toEqual(first);
  });

  it("数组字段也是副本：改原数组不影响快照", () => {
    const calls = counters();
    const docIds = ["DOC-0001", "DOC-0002"];
    const payloads: ProbePayloadMap = { ...emptyPayloads(), resolve: { gap_id: "GAP-1001", linked_doc_id: docIds } };
    publishProbe(calls, payloads, true);
    docIds.push("DOC-9999");
    const snap = JSON.parse(JSON.stringify(probeOf()));
    expect(snap.lastPayload.resolve.linked_doc_id).toEqual(["DOC-0001", "DOC-0002"]);
  });

  it("白名单之外的字段不写进快照", () => {
    const calls = counters();
    const payloads: ProbePayloadMap = {
      ...emptyPayloads(),
      dismiss: { gap_id: "GAP-1001", dismiss_reason: "重复问题", internal_token: "secret-token", raw_body: { admin: true } },
      reject: { correction_id: "COR-2001", reject_reason: "证据不足", reviewer_email: "a@b.c" },
    };
    publishProbe(calls, payloads, true);
    const snap = JSON.parse(JSON.stringify(probeOf()));
    expect(Object.keys(snap.lastPayload.dismiss).sort()).toEqual([...PAYLOAD_WHITELIST.dismiss].sort());
    expect(Object.keys(snap.lastPayload.reject).sort()).toEqual([...PAYLOAD_WHITELIST.reject].sort());
    const asText = JSON.stringify(snap);
    expect(asText).not.toContain("internal_token");
    expect(asText).not.toContain("secret-token");
    expect(asText).not.toContain("reviewer_email");
    expect(asText).not.toContain("raw_body");
  });

  it("四个白名单桶都只保留两个字段", () => {
    expect(Object.keys(PAYLOAD_WHITELIST).sort()).toEqual(["assign", "dismiss", "reject", "resolve"]);
    for (const key of Object.keys(PAYLOAD_WHITELIST)) expect(PAYLOAD_WHITELIST[key as keyof typeof PAYLOAD_WHITELIST].length).toBe(2);
  });
});