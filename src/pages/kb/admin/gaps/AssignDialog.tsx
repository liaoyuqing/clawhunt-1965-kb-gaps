import { useState } from "react";
import { MEMBERS } from "../../../../services/mock/client";
import { validateAssignOwner } from "../../../../utils/validators";

interface AssignDialogProps {
  gapId: string;
  gapQuestion: string;
  onCancel: () => void;
  /** 只在通过 validateAssignOwner 之后才被调用，因此父组件的 request 计数不会因空选而增加。 */
  onConfirm: (ownerId: string) => void;
}

/** 指派：必须选一个负责人，未选时确认按钮 disabled。 */
export function AssignDialog({ gapId, gapQuestion, onCancel, onConfirm }: AssignDialogProps) {
  const [ownerId, setOwnerId] = useState("");
  const checked = validateAssignOwner(ownerId);

  return (
    <div className="kb-dialog-mask" role="presentation">
      <div className="kb-dialog" role="dialog" aria-modal="true" aria-label="指派负责人" data-testid="assign-dialog" data-gap-id={gapId}>
        <header className="kb-dialog__head">
          <h2 className="kb-dialog__title">指派负责人</h2>
          <p className="kb-dialog__sub">{gapQuestion}</p>
        </header>
        <div className="kb-dialog__body">
          <label className="kb-field">
            <span className="kb-field__label">负责人（必选）</span>
            <select
              data-testid="assign-owner"
              aria-label="负责人"
              value={ownerId}
              onChange={(event) => setOwnerId(event.target.value)}
            >
              <option value="">请选择负责人</option>
              {MEMBERS.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}（{member.role}）
                </option>
              ))}
            </select>
          </label>
          {!checked.ok ? (
            <p className="kb-field__error" data-testid="assign-error" role="alert">
              {checked.error}
            </p>
          ) : null}
        </div>
        <footer className="kb-dialog__foot">
          <button type="button" data-testid="assign-cancel" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="kb-btn kb-btn--primary"
            data-testid="assign-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string);
            }}
          >
            确认指派
          </button>
        </footer>
      </div>
    </div>
  );
}
