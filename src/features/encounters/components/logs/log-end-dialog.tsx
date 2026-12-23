import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CustomButton, CustomDialog, CustomLabel, TimePickerField } from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { applyServerFieldErrors } from '../../../../lib/form-errors';
import { describeApiError } from '../../../../lib/api-error';
import { palette } from '../../../../theme/palette';
import { ivRateLabel, ivSolutionOf, nowSeconds, type LogRow } from '../../constants/logs';
import { formErrorSx, helperSx } from '../styles';
import { buildIvEndSchema, buildOxygenEndSchema, type IvEndValues, type OxygenEndValues } from './log-end-schema';

interface LogEndDialogProps {
  kind: 'iv' | 'oxygen';
  row: LogRow | null;
  busy: boolean;
  onClose: () => void;
  onEnd: (payload: Record<string, unknown>) => Promise<void>;
}

/** End an IV ("Volume left in the bag") or oxygen ("Time it came off") — design wording, RHF + zod. */
export default function LogEndDialog({ kind, row, busy, onClose, onEnd }: LogEndDialogProps) {
  const hung = Number(row?.volume_ml ?? 0);
  return (
    <CustomDialog open={row !== null} onClose={onClose} title={kind === 'iv' ? 'End this IV solution?' : 'End this oxygen?'} width={{ xs: '92vw', sm: 440 }}>
      <Typography sx={{ fontSize: 13, color: palette.text.primary, mb: 2 }}>
        {kind === 'iv'
          ? `${ivSolutionOf(row)}, ${hung} ml hung at ${ivRateLabel(row?.rate_ml_h)}.`
          : `${String(row?.delivery ?? '')} at ${row?.flow_lpm == null ? '—' : Number(row.flow_lpm)} L/min${row?.indication ? `, started for ${String(row.indication).toLowerCase()}` : ''}.`}
      </Typography>
      {kind === 'iv'
        ? <IvEndForm hung={hung} busy={busy} onClose={onClose} onEnd={onEnd} />
        : <OxygenEndForm startedAt={String(row?.started_at ?? '')} busy={busy} onClose={onClose} onEnd={onEnd} />}
    </CustomDialog>
  );
}

type FormProps = { busy: boolean; onClose: () => void; onEnd: (payload: Record<string, unknown>) => Promise<void> };
function Footer({ busy, label, error, onClose }: { busy: boolean; label: string; error: string | null; onClose: () => void }) {
  return (
    <>
      {error && <Typography role="alert" sx={{ ...formErrorSx, mt: 1.5 }}>{error}</Typography>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, mt: 2 }}>
        <CustomButton variant="outline" onClick={onClose} disabled={busy}>Cancel</CustomButton>
        <CustomButton type="submit" loading={busy}>{label}</CustomButton>
      </Box>
    </>
  );
}

function IvEndForm({ hung, busy, onClose, onEnd }: FormProps & { hung: number }) {
  const [error, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, setError } = useForm<IvEndValues>({ resolver: zodResolver(buildIvEndSchema(hung)), defaultValues: { left_ml: '0' }, mode: 'onChange' });
  const left = useWatch({ control, name: 'left_ml' });
  const submit = handleSubmit(async (values) => {
    setFormError(null);
    // The end is stamped the moment it is filed, to the second (design "Ended: 7:35:30 PM").
    try { await onEnd({ left_ml: Number(values.left_ml), ended_at: nowSeconds() }); onClose(); } catch (e) {
      if (!applyServerFieldErrors(e, setError, (f) => (f === 'left_ml' ? 'left_ml' : null))) setFormError(describeApiError(e, 'Could not end this row.'));
    }
  });
  return (
    <Box component="form" noValidate onSubmit={submit}>
      <CustomLabel label="Volume left in the bag (ml)" isRequired />
      <RHFInput<IvEndValues> name="left_ml" control={control} placeholder="0" isNumeric bgWhite />
      {left !== '' && !Number.isNaN(Number(left)) && (
        <Typography sx={{ ...helperSx, mt: 0.5 }}>Infused: {Math.max(0, hung - Number(left))} ml</Typography>
      )}
      <Typography sx={{ ...helperSx, mt: 0.5 }}>Read it off the bag as it comes down. The rest is recorded as infused.</Typography>
      <Footer busy={busy} label="End solution" error={error} onClose={onClose} />
    </Box>
  );
}

function OxygenEndForm({ startedAt, busy, onClose, onEnd }: FormProps & { startedAt: string }) {
  const [error, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, setError } = useForm<OxygenEndValues>({
    resolver: zodResolver(buildOxygenEndSchema(startedAt)), defaultValues: { stopped_at: nowSeconds().slice(0, 5) }, mode: 'onChange',
  });
  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try { await onEnd({ stopped_at: values.stopped_at }); onClose(); } catch (e) {
      if (!applyServerFieldErrors(e, setError, (f) => (f === 'stopped_at' ? 'stopped_at' : null))) setFormError(describeApiError(e, 'Could not end this row.'));
    }
  });
  return (
    <Box component="form" noValidate onSubmit={submit}>
      <CustomLabel label="Time it came off" isRequired />
      <Controller name="stopped_at" control={control} render={({ field, fieldState }) => (
        <TimePickerField value={field.value} onChange={field.onChange} hasError={Boolean(fieldState.error)} errorMessage={fieldState.error?.message} showClearIcon={false} />
      )} />
      <Typography sx={{ ...helperSx, mt: 0.5 }}>Defaults to now. Correct it if the patient came off oxygen before anyone got to this.</Typography>
      <Footer busy={busy} label="End oxygen" error={error} onClose={onClose} />
    </Box>
  );
}
