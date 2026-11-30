/**
 * 三条硬校验的纯函数层。
 * 对话框按钮态、提交处理器的早退分支、mock client 的前置断言都调用这里，
 * 保证三层的判定标准是同一个，不会出现「按钮说不能提交，处理器却放行」的裂缝。
 */

export const REASON_MAX = 200;

export interface CheckResult {
  ok: boolean;
  /** 通过校验后的规范化值（原因去首尾空白；文档 id 去重去空）。 */
  value: string | string[];
  error: string;
}

const pass = (value: string | string[]): CheckResult => ({ ok: true, value, error: "" });
const fail = (value: string | string[], error: string): CheckResult => ({ ok: false, value, error });

/** 去掉首尾空白与全角空格；全空白视为未填写。 */
export function normalizeReason(raw: string): string {
  return (raw ?? "").replace(/\u3000/g, " ").trim();
}

/**
 * AC2：「不处理」的原因必填。
 * 只允许空白字符时仍然算空，这是最容易被漏掉的边界。
 */
export function validateDismissReason(raw: string): CheckResult {
  const reason = normalizeReason(raw);
  if (reason.length === 0) {
    return fail("", "不处理必须填写原因");
  }
  if (reason.length > REASON_MAX) {
    return fail(reason, `原因最多 ${REASON_MAX} 字，当前 ${reason.length} 字`);
  }
  return pass(reason);
}

/**
 * AC3：「标记已解决」必须先选关联文档。
 * 至少要有一篇；重复 id 只算一篇（去重后再判空）。
 */
export function validateResolveDocs(docIds: string[]): CheckResult {
  const ids = Array.from(new Set((docIds ?? []).filter((id) => typeof id === "string" && id.trim().length > 0)));
  if (ids.length === 0) {
    return fail([], "请选择关联文档");
  }
  return pass(ids);
}

/** 纠错驳回同样要填原因（提案承诺），复用同一套空白判定。 */
export function validateRejectReason(raw: string): CheckResult {
  const reason = normalizeReason(raw);
  if (reason.length === 0) {
    return fail("", "驳回必须填写原因");
  }
  if (reason.length > REASON_MAX) {
    return fail(reason, `原因最多 ${REASON_MAX} 字，当前 ${reason.length} 字`);
  }
  return pass(reason);
}

/** 指派必须选中一个负责人。 */
export function validateAssignOwner(ownerId: string): CheckResult {
  if (!ownerId || ownerId.trim().length === 0) {
    return fail("", "请选择负责人");
  }
  return pass(ownerId.trim());
}
