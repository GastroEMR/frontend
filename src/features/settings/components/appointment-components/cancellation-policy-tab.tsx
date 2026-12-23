import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CardSkeleton, CustomButton, CustomInput } from '../../../../components/common';
import { RHFSelect } from '../../../../components/common/rhf-wrappers';
import { palette } from '../../../../theme/palette';
import { CANCELLATION_WINDOW_UNIT_OPTIONS } from '../../constants/appointment-constants/appointment-status-constants';
import { useCancellationPolicy } from '../../hooks/appointment-hooks/appointment-use-cancellation-policy';
import type { CancellationWindowUnit } from '../../types';
import {
  buildCancellationPolicySchema,
  type CancellationPolicyFormValues,
} from './cancellation-policy-schema';
import PermissionGate from '../../../auth/components/permission-gate';

/**
 * The sentence's own words. Plain inline text, so a line breaks between words and the next field or word
 * fills whatever room is left, rather than a whole phrase jumping to the next line.
 */
const SentenceText = ({ children }: { children: React.ReactNode }) => (
  <Typography
    component="span"
    // 44px: the input's height, so the words stay level with the fields when one of
    // them grows an (empty) helper line in its error state.
    sx={{ fontSize: { xs: 13, sm: 14 }, lineHeight: '44px', color: palette.text.primary, verticalAlign: 'middle', mr: { xs: 0.75, sm: 1.25 } }}
  >
    {children}
  </Typography>
);

/** A field sitting in the sentence like a word. */
const InlineField = ({ width, children }: { width: Record<string, number>; children: React.ReactNode }) => (
  <Box sx={{ display: 'inline-block', verticalAlign: 'middle', width, mr: { xs: 0.75, sm: 1.25 } }}>{children}</Box>
);

/**
 * The Cancellation Policy tab: one card holding the policy written as the
 * sentence it is, and a Save button beneath it.
 */
export default function CancellationPolicyTab() {
  const { policy, isLoading, loadError, isSaving, save, snackbar } = useCancellationPolicy();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancellationPolicyFormValues>({
    resolver: zodResolver(buildCancellationPolicySchema()),
    // `values` (not `defaultValues`) so the form fills in when the fetch lands
    // and follows the server after a save, with no reset effect of its own.
    values: policy && {
      window: String(policy.window),
      windowUnit: policy.windowUnit,
      fee: String(policy.fee),
      // Dollars only: a policy stored as a percent shows its number as dollars, and saves as such.
      feeKind: 'amount',
    },
    // Re-validate as the user fixes a field, so a corrected number clears its
    // error without waiting for another submit.
    mode: 'onChange',
  });

  const submit = handleSubmit(async (entered) => {
    const saved = await save({
      window: Number(entered.window),
      windowUnit: entered.windowUnit as CancellationWindowUnit,
      fee: Number(entered.fee),
      feeKind: 'amount',
    });
    if (saved) reset(entered);
  });

  if (loadError) {
    return (
      <Typography sx={{ fontSize: 13, color: palette.negative.main }}>{loadError}</Typography>
    );
  }

  if (isLoading || !policy) {
    return (
      <Box aria-busy aria-label="Loading cancellation policy">
        <CardSkeleton fields={4} />
      </Box>
    );
  }

  return (
    <Box
      component="form"
      onSubmit={submit}
      noValidate
      sx={{ height: '100%', minHeight: 0, overflowY: 'auto', px: 0.25, pb: 0.5 }}
    >
      {/*
        `flexWrap` with the fields inline: the sentence reflows on a narrow
        screen instead of the fields dropping into a column and taking the
        words with them.
      */}
      {/*
        The policy as two flowing sentences: words and fields are inline, so a line fills before it wraps.
        The two numbers outline in red but carry no message of their own (a sentence under a narrow field
        wraps into a column); the messages are listed under the sentence instead.
      */}
      <Box
        sx={{
          p: 2,
          borderRadius: '12px',
          border: `1px solid ${palette.neutral['10']}`,
          backgroundColor: palette.background.default,
        }}
      >
        <Box>
          <SentenceText>If a Patient cancels within</SentenceText>
          <InlineField width={{ xs: 60, sm: 92 }}>
            <Controller
              name="window"
              control={control}
              render={({ field, fieldState }) => (
                <CustomInput
                  name={field.name}
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                  placeholder="24"
                  // Digits and "." at the field: a typed decimal stays as typed and
                  // the schema refuses it, never silently becomes another number (KAN-2453).
                  isDecimal
                  maxLength={4}
                  hasError={!!fieldState.error}
                  bgWhite
                />
              )}
            />
          </InlineField>
          <InlineField width={{ xs: 96, sm: 130 }}>
            <RHFSelect<CancellationPolicyFormValues> enableDeselect={false}
              name="windowUnit"
              control={control}
              placeholder="Select"
              items={CANCELLATION_WINDOW_UNIT_OPTIONS}
              bgWhite
              fontSize="14px"
            />
          </InlineField>
        </Box>

        <Box sx={{ mt: { xs: 0.5, sm: 1 } }}>
          <SentenceText>of the appointment, charge a $</SentenceText>
          <InlineField width={{ xs: 60, sm: 92 }}>
            <Controller
              name="fee"
              control={control}
              render={({ field, fieldState }) => (
                <CustomInput
                  name={field.name}
                  value={field.value}
                  onChange={(event) => field.onChange(event.target.value)}
                  placeholder="100"
                  isDecimal
                  maxLength={5}
                  hasError={!!fieldState.error}
                  bgWhite
                />
              )}
            />
          </InlineField>
          <SentenceText>cancellation fee.</SentenceText>
        </Box>
      </Box>

      {[errors.window, errors.fee].map(
        (error) =>
          error?.message && (
            <Typography
              key={error.message}
              role="alert"
              sx={{ mt: 1, fontSize: 12, color: palette.negative.main }}
            >
              {error.message}
            </Typography>
          ),
      )}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        {/* Always clickable: a Save that goes grey says nothing about why,
            while a click shows the offending field its message. */}
        <PermissionGate permission="settings.edit_cancellation_policy">
          <CustomButton type="submit" loading={isSaving}>
            Save
          </CustomButton>
        </PermissionGate>
      </Box>
      {snackbar}
    </Box>
  );
}
