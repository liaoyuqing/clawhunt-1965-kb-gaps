import { useState } from "react";
import { Button, Dialog, Textarea } from "tdesign-react";
import { REASON_MAX, validateDismissReason } from "../../../../utils/validators";

interface DismissDialogProps {
  gapId: string;
  gapQuestion: string;
  onCancel: () => void;
  /** 只在原因通过必填校验后才回调 —— 这是 AC2 的「调用次数为 0」来源。 */
  onConfirm: (reason: string) => void;
}

/**
 * AC2 的三层拦截（组件换成了 TDesign Dialog + Textarea + Button，规则一条没动）：
 * 1) 按钮 disabled：原因 trim 后为空即禁用（TDesign Button 用 tag="button"，渲染成真 <button disabled>）；
 * 2) 处理器早退：onClick 第一行 if (!checked.ok) return；
 * 3) mock client 前置断言：dismissGap 收到空原因抛 REASON_REQUIRED。
 * 任何一层单独失效，另外两层仍然挡住写入。
 */
export function DismissDialog({ gapId, gapQuestion, onCancel, onConfirm }: DismissDialogProps) {
  const [reason, setReason] = useState("");
  const checked = validateDismissReason(reason);

  return (
    <Dialog
      visible
      header="不处理"
      width={560}
      data-testid="dismiss-dialog"
      data-gap-id={gapId}
      onClose={onCancel}
      footer={
        <div className="kb-dialog__foot">
          <Button tag="button" theme="default" variant="outline" data-testid="dismiss-cancel" onClick={onCancel}>
            取消
          </Button>
          <Button
            tag="button"
            theme="primary"
            data-testid="dismiss-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string);
            }}
          >
            确认不处理
          </Button>
        </div>
      }
    >
      <p className="kb-dialog__sub">{gapQuestion}</p>
      <label className="kb-field">
        <span className="kb-field__label">不处理原因（必填）</span>
        <Textarea
          data-testid="dismiss-reason"
          aria-label="不处理原因"
          maxLength={REASON_MAX}
          value={reason}
          placeholder="写清为什么不入知识库，例如：属于个案，由会员经理按单处理"
          onChange={(next) => setReason(next)}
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
    </Dialog>
  );
}
