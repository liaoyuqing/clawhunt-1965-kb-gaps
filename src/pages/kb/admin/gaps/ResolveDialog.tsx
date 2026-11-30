import { useEffect, useRef, useState } from "react";
import type { DocHit } from "../../../../types";
import { searchDocs } from "../../../../services/mock/client";
import { validateResolveDocs } from "../../../../utils/validators";

interface ResolveDialogProps {
  gapId: string;
  gapQuestion: string;
  onCancel: () => void;
  /** 只在有选中文档时回调；父组件据此保证未选时 request 计数为 0。 */
  onConfirm: (docIds: string[]) => void;
}

export const SEARCH_DEBOUNCE_MS = 300;

/**
 * 「标记已解决」要求先选关联文档。
 *
 * 三层拦截：
 * 1) 按钮 disabled —— checked.ok 为 false 时按钮不可点；
 * 2) 处理器早退 —— onClick 里第一行再判一次，防止按钮被程序化触发；
 * 3) mock client 前置断言 —— resolveGap() 收到空 docIds 会抛 DOC_REQUIRED。
 *
 * 搜索走 300ms 防抖：输入「会员」时只发一次请求，而不是每个字符一次。
 */
export function ResolveDialog({ gapId, gapQuestion, onCancel, onConfirm }: ResolveDialogProps) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<DocHit[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const runSearch = (value: string) => {
    setSearching(true);
    void searchDocs(value).then((page) => {
      if (!alive.current) return;
      setHits(page.items);
      setSearching(false);
      setSearched(true);
    });
  };

  const onQueryChange = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => runSearch(value), SEARCH_DEBOUNCE_MS);
  };

  const checked = validateResolveDocs(selected);

  const toggle = (docId: string) => {
    setSelected((prev) => (prev.indexOf(docId) >= 0 ? prev.filter((id) => id !== docId) : [...prev, docId]));
  };

  return (
    <div className="kb-dialog-mask" role="presentation">
      <div
        className="kb-dialog kb-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-label="标记已解决"
        data-testid="resolve-dialog"
        data-gap-id={gapId}
        data-selected-count={selected.length}
      >
        <header className="kb-dialog__head">
          <h2 className="kb-dialog__title">标记已解决</h2>
          <p className="kb-dialog__sub">{gapQuestion}</p>
        </header>
        <div className="kb-dialog__body">
          <label className="kb-field">
            <span className="kb-field__label">先搜出要关联的知识库文档（必选）</span>
            <input
              type="search"
              data-testid="resolve-doc-query"
              aria-label="搜索知识库文档"
              placeholder="输入标题关键词，例如：会员"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
            />
          </label>

          <div className="kb-doclist" data-testid="resolve-doc-results" data-result-count={hits.length} data-searched={searched ? "true" : "false"}>
            {searching ? <p className="kb-doclist__state">搜索中…</p> : null}
            {!searching && searched && hits.length === 0 ? (
              <p className="kb-doclist__state" data-testid="resolve-doc-empty">
                没有匹配的文档，换个关键词；未选中文档时不能标记已解决
              </p>
            ) : null}
            {!searching && !searched ? <p className="kb-doclist__state">先输入关键词搜索，再从结果里勾选</p> : null}
            {hits.map((doc) => {
              const active = selected.indexOf(doc.id) >= 0;
              return (
                <button
                  type="button"
                  key={doc.id}
                  className={active ? "kb-doclist__item is-active" : "kb-doclist__item"}
                  data-testid={`resolve-doc-${doc.id}`}
                  data-selected={active ? "true" : "false"}
                  aria-pressed={active}
                  onClick={() => toggle(doc.id)}
                >
                  <span className="kb-doclist__title">{doc.title}</span>
                  <span className="kb-doclist__meta">
                    {doc.id}｜{doc.space}｜{doc.docType}｜{doc.updatedAt}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="kb-field__hint" data-testid="resolve-selected">
            已选 {selected.length} 篇
          </p>
          {!checked.ok ? (
            <p className="kb-field__error" data-testid="resolve-error" role="alert">
              {checked.error}
            </p>
          ) : null}
        </div>
        <footer className="kb-dialog__foot">
          <button type="button" data-testid="resolve-cancel" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="kb-btn kb-btn--primary"
            data-testid="resolve-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string[]);
            }}
          >
            标记已解决
          </button>
        </footer>
      </div>
    </div>
  );
}
