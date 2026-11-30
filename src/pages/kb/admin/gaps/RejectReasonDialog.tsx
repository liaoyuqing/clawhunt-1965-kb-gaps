import { useState } from "react";
import { Button, Dialog, Textarea } from "tdesign-react";
import { REASON_MAX, validateRejectReason } from "../../../../utils/validators";

interface RejectReasonDialogProps {
  correctionId: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/** 纠错驳回：原因必填（提案承诺），空/全空白时确认按钮 disabled 且不回调（TDesign Dialog + Textarea + Button）。 */
export function RejectReasonDialog({ correctionId, onCancel, onConfirm }: RejectReasonDialogProps) {
  const [reason, setReason] = useState("");
  const checked = validateRejectReason(reason);

  return (
    <Dialog
      visible
      header="驳回纠错"
      width={560}
      data-testid="reject-dialog"
      data-correction-id={correctionId}
      onClose={onCancel}
      footer={
        <div className="kb-dialog__foot">
          <Button tag="button" theme="default" variant="outline" data-testid="reject-cancel" onClick={onCancel}>
            取消
          </Button>
          <Button
            tag="button"
            theme="primary"
            data-testid="reject-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string);
            }}
          >
            确认驳回
          </Button>
        </div>
      }
    >
      <p className="kb-dialog__sub">驳回必须写明原因，便于提交人补充</p>
      <label className="kb-field">
        <span className="kb-field__label">驳回原因（必填）</span>
        <Textarea
          data-testid="reject-reason"
          aria-label="驳回原因"
          maxLength={REASON_MAX}
          value={reason}
          placeholder="写清差在哪里，例如：与已生效口径文档重复"
          onChange={(next) => setReason(next)}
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
    </Dialog>
  );
}
