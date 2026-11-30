import { useState } from "react";
import { REASON_MAX, validateRejectReason } from "../../../../utils/validators";

interface RejectReasonDialogProps {
  correctionId: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/** 纠错驳回：原因必填（提案承诺），空/全空白时确认按钮 disabled 且不回调。 */
export function RejectReasonDialog({ correctionId, onCancel, onConfirm }: RejectReasonDialogProps) {
  const [reason, setReason] = useState("");
  const checked = validateRejectReason(reason);

  return (
    <div className="kb-dialog-mask" role="presentation">
      <div className="kb-dialog" role="dialog" aria-modal="true" aria-label="驳回纠错" data-testid="reject-dialog" data-correction-id={correctionId}>
        <header className="kb-dialog__head">
          <h2 className="kb-dialog__title">驳回纠错</h2>
          <p className="kb-dialog__sub">驳回必须写明原因，便于提交人补充</p>
        </header>
        <div className="kb-dialog__body">
          <label className="kb-field">
            <span className="kb-field__label">驳回原因（必填）</span>
            <textarea
              data-testid="reject-reason"
              aria-label="驳回原因"
              rows={4}
              maxLength={REASON_MAX}
              value={reason}
              placeholder="写清差在哪里，例如：与已生效口径文档重复"
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <p className="kb-field__hint" data-testid="reject-count">
            {reason.length} / {REASON_MAX}
          </p>
          {!checked.ok ? (
            <p className="kb-field__error" data-testid="reject-error" role="alert">
              {checked.error}
            </p>
          ) : null}
        </div>
        <footer className="kb-dialog__foot">
          <button type="button" data-testid="reject-cancel" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="kb-btn kb-btn--primary"
            data-testid="reject-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string);
            }}
          >
            确认驳回
          </button>
        </footer>
      </div>
    </div>
  );
}
