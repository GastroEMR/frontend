import { useRef, useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CustomButton, CustomDialog, DialogFooter } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import type { GEstimate } from '../../../../sdk/schemas';
import { eligibilityErrorMessage } from '../../../patients';
import { palette } from '../../../../theme/palette';
import { useGEstimator } from '../../hooks/use-g-estimator';
import type { AppointmentRow } from '../../types';
import { msg } from '../../../../lib/field-schemas';
import { clearStaleAllowed, gEstimatorSchema, missingBilled, toFormValues, toPayload, type GEstimatorValues } from './g-estimator-schema';
import GEstimatePreview from './g-estimate-preview';
import GEstimatorStepEncounter from './g-estimator-step-encounter';
import GEstimatorStepRates from './g-estimator-step-rates';

interface Props {
  appointment: AppointmentRow | null;
  onClose: () => void;
  onError: (message: string) => void;
}

/** The gEstimator, opened from an appointment's ⋮ menu. */
export default function GEstimatorDialog({ appointment, onClose, onError }: Props) {
  return (
    <CustomDialog open={Boolean(appointment)} onClose={onClose} title="gEstimator" width={{ xs: '96vw', md: 1000 }}>
      {appointment && <GEstimatorFlow appointment={appointment} onClose={onClose} onError={onError} />}
    </CustomDialog>
  );
}

const STEPS = ['Encounter & Procedures', 'Estimated Rates', 'Patient Estimate'];

function GEstimatorFlow({ appointment, onClose, onError }: Props & { appointment: AppointmentRow }) {
  const gEstimator = useGEstimator(appointment.uuid);
  if (gEstimator.failed) {
    return <Typography sx={{ fontSize: 14 }}>The estimate could not be opened. Close this and try again.</Typography>;
  }
  if (!gEstimator.estimate) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Skeleton variant="rounded" height={150} />
        <Skeleton variant="rounded" height={220} />
        <Skeleton variant="rounded" height={120} />
      </Box>
    );
  }
  return <GEstimatorForm gEstimator={gEstimator} estimate={gEstimator.estimate} onClose={onClose} onError={onError} />;
}

/** Mounted once the server's prefilled draft is in, so the form starts from it. */
function GEstimatorForm({ gEstimator, estimate, onClose, onError }: Omit<Props, 'appointment'> & {
  gEstimator: ReturnType<typeof useGEstimator>;
  estimate: GEstimate;
}) {
  const [step, setStep] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  // A new step starts at its top, not wherever the last one was scrolled to.
  const goTo = (next: number) => { setStep(next); top.current?.scrollIntoView({ block: 'start' }); };
  const form = useForm<GEstimatorValues>({
    resolver: zodResolver(gEstimatorSchema),
    defaultValues: toFormValues(estimate),
  });

  const save = (withRates: boolean, next: number) => form.handleSubmit(async (values) => {
    const missing = withRates ? missingBilled(values.procedures) : [];
    missing.forEach((index) => form.setError(`procedures.${index}.billed_per_unit`, { message: msg.required('Billed Per Unit') }));
    if (missing.length) return;
    try {
      const saved = await gEstimator.save(toPayload(clearStaleAllowed(values, form.formState.defaultValues as Partial<GEstimatorValues>)));
      form.reset(toFormValues(saved));
      goTo(next);
    } catch (error) {
      onError(describeApiError(error, 'The estimate could not be saved.'));
    }
  });

  // Saved first, so allowed amounts typed on this step stay (the server fills only blank ones).
  const fetchEligibility = form.handleSubmit(async (values) => {
    try {
      const { uuid } = await gEstimator.save(toPayload(values));
      form.reset(toFormValues(await gEstimator.fetchEligibility(uuid)));
    } catch (error) {
      onError(eligibilityErrorMessage(error));
    }
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography ref={top} sx={{ fontSize: 13, color: palette.text.secondary }}>
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </Typography>

      {step === 0 && <GEstimatorStepEncounter estimate={estimate} control={form.control} setValue={form.setValue} />}
      {step === 1 && (
        <GEstimatorStepRates
          estimate={estimate}
          control={form.control}
          setValue={form.setValue}
          onFetchEligibility={() => void fetchEligibility()}
          busy={gEstimator.saving}
        />
      )}
      {step === 2 && <GEstimatePreview estimate={estimate} onBack={() => goTo(1)} onClose={onClose} onError={onError} />}

      {step < 2 && (
        <DialogFooter>
          {step === 0 ? (
            <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
          ) : (
            <CustomButton variant="outline" onClick={() => goTo(0)} disabled={gEstimator.saving}>Back</CustomButton>
          )}
          {step === 0 ? (
            <CustomButton loading={gEstimator.saving} onClick={() => void save(false, 1)()}>Next Step</CustomButton>
          ) : (
            <CustomButton loading={gEstimator.saving} onClick={() => void save(true, 2)()}>
              Save Selections and Display Patient Estimate
            </CustomButton>
          )}
        </DialogFooter>
      )}
    </Box>
  );
}
