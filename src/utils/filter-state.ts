import type { Correction, Gap } from "../types";

export interface GapFilter {
  status: string;
  category: string;
}

export interface CorrectionFilter {
  status: string;
  category: string;
}

/** 未选（空串）表示「全部」，不是「筛出空状态」。 */
export function matchesGapFilter(gap: Gap, filter: GapFilter): boolean {
  if (filter.status && gap.status !== filter.status) return false;
  if (filter.category && gap.category !== filter.category) return false;
  return true;
}

export function matchesCorrectionFilter(item: Correction, filter: CorrectionFilter): boolean {
  if (filter.status && item.status !== filter.status) return false;
  if (filter.category && item.category !== filter.category) return false;
  return true;
}

export function applyGapFilter(list: Gap[], filter: GapFilter): Gap[] {
  return list.filter((gap) => matchesGapFilter(gap, filter));
}

export function applyCorrectionFilter(list: Correction[], filter: CorrectionFilter): Correction[] {
  return list.filter((item) => matchesCorrectionFilter(item, filter));
}

/** 类别下拉的候选项：从数据里现算，不写死，避免加一条数据就漏一个类别。 */
export function uniqueCategories(list: Array<{ category: string }>): string[] {
  const seen: string[] = [];
  for (const item of list) {
    if (seen.indexOf(item.category) < 0) seen.push(item.category);
  }
  return seen;
}

export const ALL = "";
