import { useState } from "react";
import { Button, Dialog } from "tdesign-react";
import { MEMBERS } from "../../../../services/mock/client";
import { validateAssignOwner } from "../../../../utils/validators";
import { FieldSelect } from "../../../../components/FieldSelect";

interface AssignDialogProps {
  gapId: string;
  gapQuestion: string;
  onCancel: () => void;
  /** 只在通过 validateAssignOwner 之后才被调用，因此父组件的 request 计数不会因空选而增加。 */
  onConfirm: (ownerId: string) => void;
}

/** 指派：必须选一个负责人，未选时确认按钮 disabled（TDesign Dialog + Select + Button）。 */
export function AssignDialog({ gapId, gapQuestion, onCancel, onConfirm }: AssignDialogProps) {
  const [ownerId, setOwnerId] = useState("");
  const checked = validateAssignOwner(ownerId);
  const options = [{ label: "请选择负责人", value: "" }, ...MEMBERS.map((member) => ({ label: `${member.name}（${member.role}）`, value: member.id }))];

  return (
    <Dialog
      visible
      header="指派负责人"
      width={520}
      data-testid="assign-dialog"
      data-gap-id={gapId}
      onClose={onCancel}
      footer={
        <div className="kb-dialog__foot">
          <Button tag="button" theme="default" variant="outline" data-testid="assign-cancel" onClick={onCancel}>
            取消
          </Button>
          <Button
            tag="button"
            theme="primary"
            data-testid="assign-confirm"
            disabled={!checked.ok}
            onClick={() => {
              if (!checked.ok) return;
              onConfirm(checked.value as string);
            }}
          >
            确认指派
          </Button>
        </div>
      }
    >
      <p className="kb-dialog__sub">{gapQuestion}</p>
      <label className="kb-field">
        <span className="kb-field__label">负责人（必选）</span>
        <FieldSelect
          testId="assign-owner"
          ariaLabel="负责人"
          placeholder="请选择负责人"
          value={ownerId}
          options={options}
          width={320}
          onChange={setOwnerId}
        />
      </label>
      {!checked.ok ? (
        <p className="kb-field__error" data-testid="assign-error" role="alert">
          {checked.error}
        </p>
      ) : null}
    </Dialog>
  );
}
