import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box } from '@mui/material';
import {
  CustomButton, CustomDialog, CustomInput, CustomLabel, compactDialogBodySx, compactDialogFooterSx, compactDialogSx,
} from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import PermissionGate from '../../../auth/components/permission-gate';
import DeviceReadingStrip from '../../../encounters/components/device-reading-strip';
import { deviceReadingFor, readingValues, savedAlone } from '../../../encounters/hooks/use-device-reading';
import { bmiFrom } from '../../../patients/components/patient-chart-components/vitals-form-schema';
import { PAIN_UNIT, TRIAGE_VITALS_FIELDS, type TriageVitals } from '../../constants/triage';
import { vitalsSchema, type VitalsFormValues } from '../../validation/vitals-schema';
import {
  vitalAutoSx,
  vitalGridSx,
  vitalLabelStyle,
  vitalUnitSx,
} from './triage-styles';

/**
 * Check Vitals (design: the window the Triage drawer's Vitals section opens).
 *
 * Centred rather than a second drawer — the triage drawer is already against
 * the right edge, and a panel sliding out over it from the same side reads as
 * the same surface changing its mind.
 *
 * Pain Score is typed here too (optional, 0–10); the drawer's scale shows the
 * same value.
 *
 * Mounted only while it is open, so each visit starts from what the drawer
 * holds rather than from what the last one left behind.
 */
export default function TriageVitalsDialog({
  vitals,
  pain,
  onClose,
  onSave,
}: {
  vitals: TriageVitals;
  pain: string;
  onClose: () => void;
  onSave: (vitals: TriageVitals, pain: string) => void;
}) {
  // The weight the clinic scale sent (a design on the dummy data). Fully autonomous, it is in the form already.
  const fromScale = deviceReadingFor('scale');
  const { control, handleSubmit, setValue } = useForm<VitalsFormValues>({
    resolver: zodResolver(vitalsSchema),
    defaultValues: {
      bp: vitals.bp, heartRate: vitals.heartRate, temperature: vitals.temperature,
      respRate: vitals.respRate, weight: vitals.weight || (fromScale && savedAlone(fromScale) ? readingValues(fromScale).weight : ''), height: vitals.height, pain,
    },
    mode: 'onTouched',
  });
  // BMI is never typed: it follows Weight and Height as they change — and only
  // valid ones, so a typo never shows a negative or absurd BMI (KAN-1815).
  const [weight, height] = useWatch({ control, name: ['weight', 'height'] });
  const valid = vitalsSchema.shape.weight.safeParse(weight).success && vitalsSchema.shape.height.safeParse(height).success;
  const bmi = valid ? bmiFrom(height, weight) : '';

  const submit = handleSubmit(({ pain: score, ...values }) => onSave({ ...values, bmi }, score));

  return (
    <CustomDialog title="Check Vitals" open onClose={onClose} width="30rem" overFlow="hidden" sx={compactDialogSx}>
      <Box component="form" onSubmit={submit} noValidate>
        <Box sx={compactDialogBodySx}>
          {fromScale ? <DeviceReadingStrip reading={fromScale} onConfirm={({ weight: confirmed }) => setValue('weight', confirmed, { shouldDirty: true, shouldValidate: true })} /> : null}
          <Box sx={vitalGridSx}>
            {TRIAGE_VITALS_FIELDS.map((field) => {
              const unit = { endAdornment: <Box component="span" sx={vitalUnitSx}>{field.unit}</Box> };
              return (
                <Box key={field.key}>
                  <CustomLabel
                    style={vitalLabelStyle}
                    isRequired={!field.computed && field.key !== 'temperature'}
                    // BMI is derived, not typed — the badge says so where the
                    // empty box would otherwise read as a question.
                    label={field.computed ? <>{field.label}<Box component="span" sx={vitalAutoSx}>auto</Box></> : field.label}
                  />
                  {field.computed ? (
                    <CustomInput
                      name={field.key}
                      ariaLabel={field.label}
                      placeholder={field.placeholder}
                      value={bmi}
                      onChange={() => {}}
                      disableField
                      InputProps={unit}
                    />
                  ) : (
                    <RHFInput
                      name={field.key as keyof VitalsFormValues}
                      control={control}
                      ariaLabel={field.label}
                      placeholder={field.placeholder}
                      InputProps={unit}
                    />
                  )}
                </Box>
              );
            })}
            <Box>
              <CustomLabel style={vitalLabelStyle} label="Pain Score" />
              <RHFInput
                name="pain"
                control={control}
                ariaLabel="Pain Score"
                placeholder="0"
                InputProps={{ endAdornment: <Box component="span" sx={vitalUnitSx}>{PAIN_UNIT}</Box> }}
              />
            </Box>
          </Box>
        </Box>
        <Box sx={compactDialogFooterSx}>
          <CustomButton variant="outline" onClick={onClose}>Cancel</CustomButton>
          <PermissionGate permission="schedule.triage">
            <CustomButton variant="primary" type="submit">Save Vitals</CustomButton>
          </PermissionGate>
        </Box>
      </Box>
    </CustomDialog>
  );
}
