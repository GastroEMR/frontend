import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog, CustomLabel, CustomSelect, CustomTextArea } from '../../../components/common';
import { msg } from '../../../lib/field-schemas';
import { palette } from '../../../theme/palette';
import { assigneeLabel, dueLabel } from '../constants/tasks-constants';
import { recipientKey, useRecipientOptions } from '../hooks/tasks-use-pickers';
import type { Recipient, Task } from '../types';

export interface TaskReassignDialogProps {
  task: Task | null;
  onClose: () => void;
  onConfirm: (to: Recipient, note: string) => Promise<void>;
}

/** W4: task line, who holds it now, the person to hand it to (no groups — KAN-2459), an optional note. */
export default function TaskReassignDialog({ task, onClose, onConfirm }: TaskReassignDialogProps) {
  const { recipients } = useRecipientOptions(task !== null);
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // People only: reassigning to a group is out of scope (KAN-2459), so the list holds people only.
  const items = recipients
    .filter((r) => r.kind === 'user' && r.id !== task?.assigned_to?.uuid)
    .map((r) => ({ value: recipientKey(r), label: r.name }));

  const close = () => { setTo(''); setNote(''); setError(null); onClose(); };
  const confirm = async () => {
    const pick = recipients.find((r) => recipientKey(r) === to);
    if (!pick) { setError(msg.select('Reassign To')); return; }
    setBusy(true);
    try { await onConfirm(pick, note.trim()); close(); } finally { setBusy(false); }
  };

  return (
    <CustomDialog open={task !== null} onClose={close} title="Reassign task" width={{ xs: '96vw', sm: 480 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          <Box component="span" sx={{ fontWeight: 600, color: palette.text.primary }}>{task?.reference}</Box> · {task?.subject}
        </Typography>
        <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
          {task && (task.assigned_to
            ? `Currently with ${task.assigned_to.full_name} — due ${dueLabel(task.due_date)}`
            : `Currently unassigned — ${assigneeLabel(task).replace(' (unowned)', '')}`)}
        </Typography>
        <Box>
          <CustomLabel label="Reassign To" isRequired />
          <CustomSelect enableDeselect={false} name="reassign-to" placeholder="Select" searchable items={items} value={to} onChange={(e) => { setTo(e.target.value); setError(null); }} hasError={Boolean(error)} errorMessage={error ?? undefined} />
        </Box>
        <Box>
          <CustomLabel label="Note" />
          <CustomTextArea name="note" placeholder="Optional — shows in the timeline" minRow={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <CustomButton variant="outline" onClick={close} disabled={busy}>Cancel</CustomButton>
          <CustomButton loading={busy} onClick={() => void confirm()}>Reassign</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
