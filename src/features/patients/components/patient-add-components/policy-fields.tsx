import { OTHER_PAYER, OTHER_PAYER_OPTION, allPayerTypes } from '../../../../lib/payer-options';
import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { Controller, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import {
  ConfirmationPopUp,
  CustomAutoComplete,
  CustomButton,
  CustomCheckbox,
  InsuranceCardSlot,
  CustomInput,
  CustomSelect,
} from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { formatDate } from '../../../../lib/formatters';
import { usePayerSearch } from '../../../../hooks/use-payer-search';
import { toSelectItems } from '../../../../lib/select-options';
import {
  COVERAGE_ORDER_OPTIONS,
  RELATIONSHIP_TO_INSURED_OPTIONS,
  SUBSCRIBER_SEX_OPTIONS,
  US_STATE_OPTIONS,
} from '../../constants/patient-add-constants';
import type { PatientAddValues } from './patient-add-schema';
import FormField from './form-field';
import {
  formGridSx,
  groupHeadSx,
  policyHeadSx,
  uploadsRowSx,
  wideSx,
} from './patient-add-styles';


interface PolicyFieldsProps {
  control: Control<PatientAddValues>;
  index: number;
  setValue: UseFormSetValue<PatientAddValues>;
  /** Absent for the only policy — a patient with insurance has at least one. */
  onRemove?: () => void;
  /** The chart's one-insurance drawer: its card is the title, "Insurance 1" is noise. */
  hideHead?: boolean;
  /** Streams a stored card image (edit on the chart); Add Patient has none stored yet. */
  cardPath?: (side: 'front' | 'back') => string;
}

/** A read-only echo of a patient field, for the "Self" subscriber. */
function Echo({ name, value }: { name: string; value: string }) {
  return <CustomInput name={name} placeholder="" value={value || '—'} onChange={() => {}} disableField />;
}

/**
 * One policy's field grid, card uploads. "Self" shows
 * the patient's own details, disabled — a subscriber who is the patient is
 * not typed twice.
 */
export default function PolicyFields({ control, index, setValue, onRemove, hideHead, cardPath }: PolicyFieldsProps) {
  const field = <K extends string>(key: K) => `policies.${index}.${key}` as const;

  const sameAddress = useWatch({ control, name: field('sameAddress') });
  const relationship = useWatch({ control, name: field('relationshipToInsured') });
  const payerType = useWatch({ control, name: field('payerType') });
  const payerUuid = useWatch({ control, name: field('payerUuid') });
  const payerName = useWatch({ control, name: field('payerName') });
  const [firstName, lastName, dob, birthSex] = useWatch({
    control,
    name: ['firstName', 'lastName', 'dob', 'birthSex'],
  });

  const [confirmRemove, setConfirmRemove] = useState(false);

  const [payerSearch, setPayerSearch] = useState('');
  const payers = usePayerSearch(payerSearch, payerType);
  const insurerOptions = [...payers.options, OTHER_PAYER_OPTION];
  const isOther = payerUuid === OTHER_PAYER;

  return (
    <Box>
      {!hideHead && (
        <Box sx={policyHeadSx}>
          <Typography sx={groupHeadSx}>Insurance {index + 1}</Typography>
          {onRemove && (
            <CustomButton variant="outline" size="sm" onClick={() => setConfirmRemove(true)}>
              Remove insurance
            </CustomButton>
          )}
        </Box>
      )}

      <Box sx={formGridSx}>
        {/* Multiple policies are supported, so the order is explicit. */}
        <FormField label="Coverage Order">
          <RHFSelect<PatientAddValues> name={field('coverageOrder')} control={control} placeholder="Select" items={toSelectItems(COVERAGE_ORDER_OPTIONS)} />
        </FormField>
        <FormField label="Payer Type">
          <Controller
            name={field('payerType')}
            control={control}
            render={({ field: f }) => (
              <CustomSelect
                name={f.name}
                placeholder="Select"
                items={toSelectItems(allPayerTypes(f.value))}
                value={f.value}
                onChange={(event) => {
                  f.onChange(event.target.value);
                  // A type change must not leave a payer of the old type behind; "Other" is under every type.
                  if (payerUuid !== OTHER_PAYER) {
                    setValue(field('payerUuid'), '');
                    setValue(field('payerName'), '');
                  }
                  setPayerSearch('');
                }}
              />
            )}
          />
        </FormField>
        <FormField label="Insurance Name" required>
          {/* Searched as typed within the type; remounted on a type change so the old pick is gone. */}
          <Controller
            name={field('payerUuid')}
            control={control}
            render={({ field: f, fieldState }) => (
              <CustomAutoComplete
                key={payerType}
                options={insurerOptions}
                value={f.value}
                initialOption={payerName ? { key: f.value, value: payerName } : null}
                onChange={(key) => {
                  f.onChange(key);
                  setValue(field('payerName'), insurerOptions.find((option) => option.key === key)?.value ?? '');
                }}
                onInputChange={setPayerSearch}
                loading={payers.loading}
                placeholder="Select"
                noOptionsText="No insurers match"
                ariaLabel="Insurance Name"
                hasError={!!fieldState.error}
                errorMessage={fieldState.error?.message}
              />
            )}
          />
        </FormField>
        {/* Not in the payer master: the card's Payer ID and name, typed. */}
        {isOther && (
          <>
            <FormField label="Payer ID" required>
              <RHFInput<PatientAddValues> name={field('otherPayerId')} control={control} placeholder="Enter Payer ID" maxLength={64} />
            </FormField>
            <FormField label="Payer Name" required>
              <RHFInput<PatientAddValues> name={field('otherPayerName')} control={control} placeholder="Enter Payer Name" maxLength={120} />
            </FormField>
          </>
        )}

        <FormField label="Member ID" required>
          <RHFInput<PatientAddValues> name={field('memberId')} control={control} placeholder="Enter Member ID" />
        </FormField>
        <FormField label="Group Number">
          <RHFInput<PatientAddValues> name={field('groupNumber')} control={control} placeholder="Enter Group Number" />
        </FormField>
        <FormField label="Effective Start Date">
          <RHFDatePicker<PatientAddValues> name={field('effectiveStart')} control={control} />
        </FormField>

        <FormField label="Effective End Date">
          <RHFDatePicker<PatientAddValues> name={field('effectiveEnd')} control={control} />
        </FormField>
        <FormField label="Patient Relationship To Insured">
          <RHFSelect<PatientAddValues> name={field('relationshipToInsured')} control={control} placeholder="Select" items={toSelectItems(RELATIONSHIP_TO_INSURED_OPTIONS)} />
        </FormField>
        {/* "Other" is typed into this same row: "Other" with no WHICH is an
            answer no claim can be built on. */}
        {relationship === 'Other' && (
          <FormField label="Relationship" required>
            <RHFInput<PatientAddValues> name={field('relationshipOther')} control={control} placeholder="Enter Relationship" />
          </FormField>
        )}

        <Typography sx={groupHeadSx}>Subscriber</Typography>
        {relationship === 'Self' ? (
          <>
            <FormField label="Subscriber First Name">
              <Echo name={field('subscriberFirst')} value={firstName} />
            </FormField>
            <FormField label="Subscriber Last Name">
              <Echo name={field('subscriberLast')} value={lastName} />
            </FormField>
            <FormField label="Subscriber Date of Birth">
              <Echo name={field('subscriberDob')} value={dob ? formatDate(dob) : ''} />
            </FormField>
            <FormField label="Subscriber Sex">
              <Echo name={field('subscriberSex')} value={birthSex} />
            </FormField>
          </>
        ) : (
          <>
            <FormField label="Subscriber First Name" required>
              <RHFInput<PatientAddValues> name={field('subscriberFirst')} control={control} placeholder="Enter Subscriber First Name" />
            </FormField>
            <FormField label="Subscriber Last Name" required>
              <RHFInput<PatientAddValues> name={field('subscriberLast')} control={control} placeholder="Enter Subscriber Last Name" />
            </FormField>
            <FormField label="Subscriber Date of Birth">
              <RHFDatePicker<PatientAddValues> name={field('subscriberDob')} control={control} disableFuture />
            </FormField>
            <FormField label="Subscriber Sex">
              <RHFSelect<PatientAddValues> name={field('subscriberSex')} control={control} placeholder="Select" items={toSelectItems(SUBSCRIBER_SEX_OPTIONS)} />
            </FormField>
            <Box sx={{ display: 'flex', alignItems: 'flex-end', pb: 0.75 }}>
              <Controller
                name={field('sameAddress')}
                control={control}
                render={({ field: f }) => (
                  <CustomCheckbox checked={f.value} onChange={() => f.onChange(!f.value)} label="Address same as patient" />
                )}
              />
            </Box>

            {/* Unticking the box is a question, answered directly under it. */}
            {!sameAddress && (
              <Box sx={{ ...(formGridSx as object), ...(wideSx as object) }}>
                <FormField label="Address Line 1" required>
                  <RHFInput<PatientAddValues> name={field('subscriberAddress1')} control={control} placeholder="Street Address" />
                </FormField>
                <FormField label="Address Line 2">
                  <RHFInput<PatientAddValues> name={field('subscriberAddress2')} control={control} placeholder="Apt, Suite, Unit (Optional)" />
                </FormField>
                <FormField label="City" required>
                  <RHFInput<PatientAddValues> name={field('subscriberCity')} control={control} placeholder="Enter City" />
                </FormField>
                <FormField label="State" required>
                  <RHFSelect<PatientAddValues> enableDeselect={false} name={field('subscriberState')} control={control} placeholder="Select" searchable items={toSelectItems(US_STATE_OPTIONS)} />
                </FormField>
                <FormField label="ZIP Code" required>
                  <RHFInput<PatientAddValues> name={field('subscriberZip')} control={control} placeholder="00000" zipCode />
                </FormField>
              </Box>
            )}
          </>
        )}

        <Typography sx={groupHeadSx}>Insurance card</Typography>
        {/* The same slot the Insurance tab draws, as a picker: the preview is a
            `blob:` URL until save turns it into the bytes the record carries. */}
        <Box sx={uploadsRowSx}>
          {(['front', 'back'] as const).map((side) => (
            <Controller
              key={side}
              name={field(side === 'front' ? 'cardFrontUrl' : 'cardBackUrl')}
              control={control}
              render={({ field: { value, onChange } }) => (
                <InsuranceCardSlot side={side} url={value} onChange={onChange} path={cardPath?.(side)} />
              )}
            />
          ))}
        </Box>
      </Box>

      {onRemove && (
        <ConfirmationPopUp
          open={confirmRemove}
          destructive
          title="Remove Insurance?"
          confirmLabel="Remove"
          message="Are you sure you want to remove this insurance? This action cannot be undone."
          onClose={() => setConfirmRemove(false)}
          onConfirm={() => {
            setConfirmRemove(false);
            onRemove();
          }}
        />
      )}
    </Box>
  );
}
