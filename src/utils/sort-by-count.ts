import type { Gap } from "../types";

/**
 * 按「次数」降序；次数相同按最近提问时间倒序；再相同按 id 升序。
 * 最后一级比较是稳定排序的保险：没有它，相等元素的相对顺序取决于引擎实现，
 * 「首行次数为最大值」这类断言会在不同 Node 版本上摇摆。
 */
export function compareByCountDesc(a: Gap, b: Gap): number {
  if (b.count !== a.count) return b.count - a.count;
  if (a.lastAskedAt !== b.lastAskedAt) return a.lastAskedAt < b.lastAskedAt ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sortByCountDesc(list: Gap[]): Gap[] {
  return [...list].sort(compareByCountDesc);
}

/** 视图上要证明「严格不增」，测试用这个谓词读断言。 */
export function isCountNonIncreasing(list: Gap[]): boolean {
  for (let i = 1; i < list.length; i += 1) {
    if (list[i - 1]!.count < list[i]!.count) return false;
  }
  return true;
}
