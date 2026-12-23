import { useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { CustomAutoComplete, CustomButton, CustomDialog, CustomInput } from '../../../components/common';
import { RHFInput } from '../../../components/common/rhf-wrappers';
import { usePayerSearch } from '../../../hooks/use-payer-search';
import { OTHER_PAYER, OTHER_PAYER_OPTION, payerOptionsWithId } from '../../../lib/payer-options';
import { buttonSm, dialogWidth } from './referral-control-styles';
import {
  insuranceUpdateSchema,
  updateRows,
  type FaxInsurance,
  type InsuranceUpdateValues,
} from './referral-insurance-update-schema';
import { actionsSx, dialogBodySx, ledeSx } from './referral-process-dialogs-styles';
import { changedTagSx, updateGridSx, updateHeadSx, updateLabelSx } from './referral-insurance-update-styles';

/** One row: the field, the fax's reading (read-only), and the value it is being updated to. */
function Row({ label, fax, changes, required, children }: {
  label: string;
  fax: string;
  changes: boolean;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <Typography sx={updateLabelSx}>
        {label}
        {required ? ' *' : ''}
      </Typography>
      <CustomInput name={`fax-${label}`} placeholder="" value={fax || 'Not on the fax'} onChange={() => {}} disableField />
      <Box sx={{ minWidth: 0 }}>
        {children}
        {changes ? <Typography sx={changedTagSx}>Changed from the fax</Typography> : null}
      </Box>
    </>
  );
}

/**
 * Update insurance: the fax's payer and policy numbers on the left, exactly as
 * read; what the referral will use on the right, editable. A payer is searched
 * in the payer list (by name or Payer ID), or typed as "Other". Nothing reaches
 * the Process form until Update.
 */
export function InsuranceUpdateDialog({ fax, initial, onCancel, onApply }: {
  fax: FaxInsurance;
  initial: InsuranceUpdateValues;
  onCancel: () => void;
  onApply: (values: InsuranceUpdateValues, changes: number) => void;
}) {
  const { control, handleSubmit, setValue } = useForm<InsuranceUpdateValues>({
    resolver: zodResolver(insuranceUpdateSchema),
    defaultValues: initial,
  });
  const values = useWatch({ control }) as InsuranceUpdateValues;
  const rows = updateRows(fax, values);
  const changed = (label: string) => rows.find((row) => row.label === label)?.changes ?? false;
  const changes = rows.filter((row) => row.changes).length;
  const other = values.insurer === OTHER_PAYER;

  // The payer list searched as typed; each payer shows its Payer ID, so an ID can be checked against the fax.
  const [search, setSearch] = useState('');
  const found = usePayerSearch(search);
  const payers = found.payers;
  const options = [...payerOptionsWithId(payers), OTHER_PAYER_OPTION];
  const pinned = values.insurer && !other
    ? { key: values.insurer, value: values.insurerPayerId ? `${values.insurerName} · ${values.insurerPayerId}` : values.insurerName }
    : null;

  const pick = (key: string) => {
    const payer = payers.find((row) => row.uuid === key);
    setValue('insurer', key, { shouldValidate: true });
    setValue('insurerName', payer?.name ?? '');
    setValue('insurerPayerId', payer?.payer_id ?? '');
    setValue('insurerPayerType', payer?.payer_type ?? '');
    // "Other" starts from what the fax printed, for the desk to correct.
    if (key === OTHER_PAYER) {
      if (!values.otherPayerName) setValue('otherPayerName', fax.insurer);
      if (!values.otherPayerId) setValue('otherPayerId', fax.payerId);
    }
  };

  return (
    <CustomDialog title="Update insurance" open onClose={onCancel} width={dialogWidth('46rem')}>
      <Box component="form" noValidate sx={dialogBodySx} onSubmit={handleSubmit((next) => onApply(next, changes))}>
        <Typography sx={ledeSx}>
          The left column is what the fax says; it is kept as read. The right column is what this referral will use —
          search the payer list by Insurance Name or Insurance ID, or choose Other to type the insurance.
        </Typography>
        <Box sx={updateGridSx}>
          <span />
          <Typography sx={updateHeadSx}>From the fax</Typography>
          <Typography sx={updateHeadSx}>Updating to</Typography>

          <Row label="Insurance Name" fax={fax.insurer} changes={changed('Insurance Name')} required>
            <Controller
              name="insurer"
              control={control}
              render={({ field, fieldState }) => (
                <CustomAutoComplete
                  options={options}
                  value={field.value}
                  initialOption={pinned}
                  onChange={pick}
                  onInputChange={setSearch}
                  loading={found.loading}
                  placeholder="Select"
                  noOptionsText="No insurers match"
                  ariaLabel="Insurance Name"
                  hasError={!!fieldState.error}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
          </Row>
          {other ? (
            <>
              <Row label="Other Insurance Name" fax={fax.insurer} changes={changed('Insurance Name')} required>
                <RHFInput<InsuranceUpdateValues> name="otherPayerName" control={control} placeholder="Enter Other Insurance Name" maxLength={120} />
              </Row>
              <Row label="Insurance ID" fax={fax.payerId} changes={changed('Insurance ID')} required>
                <RHFInput<InsuranceUpdateValues> name="otherPayerId" control={control} placeholder="Enter Insurance ID" maxLength={64} />
              </Row>
            </>
          ) : (
            <Row label="Insurance ID" fax={fax.payerId} changes={changed('Insurance ID')}>
              {/* A listed payer brings its own ID; to change it, pick another payer. */}
              <CustomInput name="insurerPayerId" placeholder="" value={values.insurerPayerId || '—'} onChange={() => {}} disableField />
            </Row>
          )}
          <Row label="Member ID" fax={fax.memberId} changes={changed('Member ID')} required>
            <RHFInput<InsuranceUpdateValues> name="memberId" control={control} placeholder="Enter Member ID" maxLength={64} />
          </Row>
          <Row label="Group Number" fax={fax.groupNumber} changes={changed('Group Number')}>
            <RHFInput<InsuranceUpdateValues> name="groupNumber" control={control} placeholder="Enter Group Number" maxLength={64} />
          </Row>
        </Box>
        <Box sx={actionsSx}>
          <Typography sx={{ ...ledeSx, mr: 'auto' }}>
            {changes ? `${changes} field${changes === 1 ? '' : 's'} will differ from the fax.` : 'Same as the fax.'}
          </Typography>
          <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={onCancel}>
            Cancel
          </CustomButton>
          <CustomButton variant="primary" size="sm" sx={buttonSm} type="submit">
            Update
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
