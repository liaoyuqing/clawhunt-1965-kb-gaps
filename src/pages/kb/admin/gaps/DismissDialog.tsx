import { useState } from "react";
import { REASON_MAX, validateDismissReason } from "../../../../utils/validators";

interface DismissDialogProps {
  gapId: string;
  gapQuestion: string;
  onCancel: () => void;
  /** 只在原因通过必填校验后才回调 —— 这是 AC2 的「调用次数为 0」来源。 */
  onConfirm: (reason: string) => void;
}

/**
 * AC2 的三层拦截：
 * 1) 按钮 disabled：原因 trim 后为空即禁用；
 * 2) 处理器早退：onClick 第一行 if (!checked.ok) return；
 * 3) mock client 前置断言：dismissGap 收到空原因抛 REASON_REQUIRED。
 * 任何一层单独失效，另外两层仍然挡住写入。
 */
export function DismissDialog({ gapId, gapQuestion, onCancel, onConfirm }: DismissDialogProps) {
  const [reason, setReason] = useState("");
  const checked = validateDismissReason(reason);

  return (
    <div className="kb-dialog-mask" role="presentation">
      <div className="kb-dialog" role="dialog" aria-modal="true" aria-label="不处理" data-testid="dismiss-dialog" data-gap-id={gapId}>
        <header className="kb-dialog__head">
          <h2 className="kb-dialog__title">不处理</h2>
          <p className="kb-dialog__sub">{gapQuestion}</p>
        </header>
        <div className="kb-dialog__body">
          <label className="kb-field">
            <span className="kb-field__label">不处理原因（必填）</span>
            <textarea
              data-testid="dismiss-reason"
              aria-label="不处理原因"
              rows={4}
              maxLength={REASON_MAX}
              value={reason}
              placeholder="写清为什么不入知识库，例如：属于个案，由会员经理按单处理"
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <p className="kb-field__hint" data-testid="dismiss-count">
            {reason.length} / {REASON_MAX}
          </p>
          {!checked.ok ? (
            <p className="kb-field__error" data-testid="dismiss-error" role="alert">
              {checked.error}
            </p>
          ) : null}
        </div>
        <footer className="kb-dialog__foot">
          <button type="button" data-testid="dismiss-cancel" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="kb-btn kb-btn--primary"
            data-testid="dismiss-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string);
            }}
          >
            确认不处理
          </button>
        </footer>
      </div>
    </div>
  );
}
