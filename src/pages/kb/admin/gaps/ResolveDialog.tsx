import { useEffect, useRef, useState } from "react";
import { Button, CheckTag, Dialog, Input, type InputRef } from "tdesign-react";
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
 * 搜索输入：TDesign Input 不把 data-testid 透传到内层 <input>（只透传 inputProps 到 .t-input__wrap），
 * 因此这里用组件 ref 拿到真实 input 元素再挂测试锚点 —— 交互仍然走 TDesign Input 自己的 onChange，
 * 不是为了测试而绕开组件。同 ProjectSelect 的说明。
 */
function SearchInput({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const ref = useRef<InputRef>(null);
  useEffect(() => {
    ref.current?.inputElement?.setAttribute("data-testid", "resolve-doc-query");
  }, []);
  return (
    <Input
      ref={ref}
      value={value}
      placeholder="输入标题关键词，例如：会员"
      aria-label="搜索知识库文档"
      onChange={(next) => onChange(next)}
    />
  );
}

/**
 * 「标记已解决」要求先选关联文档（TDesign Dialog + Input + CheckTag + Button）。
 *
 * 三层拦截（规则不变，只换渲染）：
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
    <Dialog
      visible
      header="标记已解决"
      width={720}
      data-testid="resolve-dialog"
      data-gap-id={gapId}
      data-selected-count={selected.length}
      onClose={onCancel}
      footer={
        <div className="kb-dialog__foot">
          <Button tag="button" theme="default" variant="outline" data-testid="resolve-cancel" onClick={onCancel}>
            取消
          </Button>
          <Button
            tag="button"
            theme="primary"
            data-testid="resolve-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string[]);
            }}
          >
            标记已解决
          </Button>
        </div>
      }
    >
      <p className="kb-dialog__sub">{gapQuestion}</p>
      <label className="kb-field">
        <span className="kb-field__label">先搜出要关联的知识库文档（必选）</span>
        <SearchInput value={query} onChange={onQueryChange} />
      </label>

      <div
        className="kb-doclist"
        data-testid="resolve-doc-results"
        data-result-count={hits.length}
        data-searched={searched ? "true" : "false"}
        data-searching={searching ? "true" : "false"}
      >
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
            <CheckTag
              key={doc.id}
              className="kb-doclist__item"
              data-testid={`resolve-doc-${doc.id}`}
              data-selected={active ? "true" : "false"}
              checked={active}
              onChange={() => toggle(doc.id)}
            >
              <span className="kb-doclist__title">{doc.title}</span>
              <span className="kb-doclist__meta">
                {doc.id}｜{doc.space}｜{doc.docType}｜{doc.updatedAt}
              </span>
            </CheckTag>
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
    </Dialog>
  );
}
