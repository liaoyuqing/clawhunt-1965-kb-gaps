export type GapStatus = "待处理" | "已指派" | "已解决" | "不处理";
export type CorrectionStatus = "待处理" | "已采纳" | "已驳回";

export interface Gap {
  id: string;
  category: string;
  question: string;
  sampleAsk: string;
  count: number;
  lastAskedAt: string;
  status: GapStatus;
  ownerId: string | null;
  ownerName: string | null;
  dismissReason: string | null;
  linkedDocIds: string[];
}

export interface Correction {
  id: string;
  category: string;
  answerSnapshot: string;
  quotedSnippet: string;
  quotedHighlight: string;
  correction: string;
  status: CorrectionStatus;
  submittedAt: string;
  rejectReason: string | null;
  linkedDocId: string | null;
}

export interface Member {
  id: string;
  name: string;
  role: string;
}

export interface DocHit {
  id: string;
  title: string;
  space: string;
  docType: string;
  updatedAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
