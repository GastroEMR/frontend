import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog, CustomLabel, CustomTextArea } from '../../../components/common';
import { msg } from '../../../lib/field-schemas';
import { palette } from '../../../theme/palette';
import type { Task } from '../types';

export type StepVerb = 'start' | 'complete' | 'cancel';

const COPY: Record<StepVerb, { title: string; prompt: string; confirm: string; danger?: boolean }> = {
  start: { title: 'Start task', prompt: 'Mark this task in progress. Add a note for the timeline if useful.', confirm: 'Start' },
  complete: { title: 'Complete task', prompt: 'Mark this task completed. Add a resolution note saying what was done.', confirm: 'Complete' },
  cancel: { title: 'Cancel task', prompt: 'This task will be cancelled. Say why, for whoever sent it.', confirm: 'Cancel task', danger: true },
};

export interface TaskStepDialogProps {
  verb: StepVerb | null;
  task: Task | null;
  onClose: () => void;
  onConfirm: (verb: StepVerb, comment: string) => Promise<void>;
}

/** Start / Complete / Cancel: one dialog, the wording by verb, a comment (W3) — mandatory resolution note on Complete (KAN-1523). */
export default function TaskStepDialog({ verb, task, onClose, onConfirm }: TaskStepDialogProps) {
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = verb !== null && task !== null;
  const copy = verb ? COPY[verb] : COPY.start;
  const noteRequired = verb === 'complete';

  const close = () => { setComment(''); setError(null); onClose(); };
  const confirm = async () => {
    if (!verb) return;
    // A cancelled task says why; the other verbs take an optional note.
    if (verb === 'cancel' && !comment.trim()) { setError(msg.required('Reason')); return; }
    setBusy(true);
    try { await onConfirm(verb, comment.trim()); close(); } finally { setBusy(false); }
  };

  return (
    <CustomDialog open={open} onClose={close} title={copy.title} width={{ xs: '96vw', sm: 480 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          <Box component="span" sx={{ fontWeight: 600, color: palette.text.primary }}>{task?.reference}</Box> · {task?.subject}
        </Typography>
        <Typography sx={{ fontSize: 14 }}>{copy.prompt}</Typography>
        <Box>
          <CustomLabel label={verb === 'cancel' ? 'Reason' : 'Comment'} isRequired={noteRequired || verb === 'cancel'} />
          <CustomTextArea
            name="comment"
            placeholder={verb === 'cancel' ? 'Why is this task being cancelled?' : noteRequired ? 'What was done to resolve this task' : 'Optional'}
            minRow={3}
            value={comment}
            onChange={(e) => { setComment(e.target.value); setError(null); }}
            hasError={Boolean(error)}
            errorMessage={error ?? undefined}
          />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <CustomButton variant="outline" onClick={close} disabled={busy}>Back</CustomButton>
          <CustomButton
            variant={copy.danger ? 'danger' : 'primary'}
            loading={busy}
            disabled={noteRequired && !comment.trim()}
            onClick={() => void confirm()}
          >
            {copy.confirm}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
