import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Controller, useFieldArray, useFormState, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { CustomAutoComplete, CustomLabel, CustomSelect } from '../../../../components/common';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import { usePayerSearch } from '../../../../hooks/use-payer-search';
import { formatMoney } from '../../../../lib/formatters';
import { allPayerTypes } from '../../../../lib/payer-options';
import { toSelectItems } from '../../../../lib/select-options';
import { useSettingsPracticeUsersList } from '../../../../sdk/settings-practice-users';
import { palette } from '../../../../theme/palette';
import { currentProfessionalFee, duplicateRates, emptyPayerRate, type AddCptCodeValues } from './add-cpt-code-schema-master';
import { payerRateGridSx, payerRateRowSx } from './payer-rate-rows-styles';

type RowProps = { control: Control<AddCptCodeValues>; index: number; setValue: UseFormSetValue<AddCptCodeValues> };

/**
 * Payer Type, then the payer box searched within it (the payer master is Claim.MD's 4,000+), the saved name shown
 * before any search. The type is the payer's own, so it is not saved: a type change drops a payer of the old type,
 * and a payer picked with no type set fills it in (KAN-2506).
 */
function PayerFields({ control, index, setValue }: RowProps) {
  const [search, setSearch] = useState('');
  const payerType = useWatch({ control, name: `payerRates.${index}.payerType` });
  const payers = usePayerSearch(search, payerType);
  return (
    <>
      <Box>
        <CustomLabel label="Payer Type" />
        <Controller
          name={`payerRates.${index}.payerType`}
          control={control}
          render={({ field }) => (
            <CustomSelect
              name={field.name}
              placeholder="Select"
              items={toSelectItems(allPayerTypes(field.value))}
              value={field.value}
              onChange={(event) => {
                field.onChange(event.target.value);
                setValue(`payerRates.${index}.payerId`, '');
                setValue(`payerRates.${index}.payerName`, '');
                setSearch('');
              }}
              bgWhite
            />
          )}
        />
      </Box>
      <Box>
        <CustomLabel label="Payer" isRequired />
        <PayerBox control={control} index={index} setValue={setValue} payers={payers} onSearch={setSearch} />
      </Box>
    </>
  );
}

function PayerBox({ control, index, setValue, payers, onSearch }: RowProps & {
  payers: ReturnType<typeof usePayerSearch>; onSearch: (text: string) => void;
}) {
  return (
    <Controller
      name={`payerRates.${index}.payerId`}
      control={control}
      render={({ field, fieldState, formState }) => {
        const saved = formState.defaultValues?.payerRates?.[index];
        return (
          <CustomAutoComplete
            options={payers.options}
            value={field.value}
            initialOption={saved?.payerId ? { key: saved.payerId, value: saved.payerName ?? '' } : null}
            onChange={(key) => {
              field.onChange(key ?? '');
              const picked = payers.payers.find((payer) => payer.uuid === key);
              if (picked) setValue(`payerRates.${index}.payerName`, picked.name);
              // A pick from the list is a live payer, whatever the row held before.
              setValue(`payerRates.${index}.payerRemoved`, false);
              if (picked?.payer_type) setValue(`payerRates.${index}.payerType`, picked.payer_type);
            }}
            onInputChange={onSearch}
            loading={payers.loading}
            placeholder="Select"
            noOptionsText="No payers match"
            ariaLabel={`Payer, rate ${index + 1}`}
            hasError={!!fieldState.error}
            errorMessage={fieldState.error?.message}
          />
        );
      }}
    />
  );
}

/**
 * The procedure's Payer Allowed Amounts: what each payer allows for it, per provider and contract period — saved with
 * the procedure (`payer_rates`). What is billed is the Professional Fee above, so it is not asked; no payer may allow
 * more than it. The gEstimator prices a line from the row for its provider and the patient's payer.
 */
export default function PayerRateRows({ control, setValue }: Omit<RowProps, 'index'>) {
  const { fields, append, remove } = useFieldArray({ control, name: 'payerRates' });
  const feeRows = useWatch({ control, name: 'feeSchedule' });
  const { errors } = useFormState({ control, name: 'payerRates' });
  const fee = currentProfessionalFee(feeRows ?? []);
  const providers = useSettingsPracticeUsersList({ type: 'provider', page_size: 200 });
  // A rate keys on the provider profile, not the login account.
  const providerOptions = (providers.data?.data.results ?? []).flatMap((user) =>
    user.profile_uuid ? [{ value: user.profile_uuid, label: user.full_name }] : []);
  // Shown as they are picked, before Save: a row repeating another's payer and provider in an overlapping period,
  // and a saved payer no longer in the payer list.
  const rates = useWatch({ control, name: 'payerRates' }) ?? [];
  const duplicates = duplicateRates(rates);

  return (
    <Box>
      <Typography sx={{ fontSize: 12, color: palette.text.secondary, mb: 1.5, lineHeight: 1.5 }}>
        What each payer allows for this procedure, per provider and contract period. The amount billed is the
        Professional Fee above{fee !== null ? ` (${formatMoney(fee, { symbol: true })} today)` : ''}; no payer may allow
        more. Leave Facility Allowed blank when the payer allows the same in an ASC or hospital.
      </Typography>

      {fields.map((row, index) => (
        <Box key={row.id} sx={payerRateRowSx}>
          <Box sx={payerRateGridSx}>
            <PayerFields control={control} index={index} setValue={setValue} />
            <Box>
              <CustomLabel label="Provider" isRequired />
              <RHFSelect<AddCptCodeValues> enableDeselect={false} name={`payerRates.${index}.providerId`} control={control}
                placeholder="Select" items={providerOptions} searchable bgWhite />
            </Box>
            <Box>
              <CustomLabel label="Allowed Amount" isRequired />
              <RHFInput<AddCptCodeValues> name={`payerRates.${index}.allowedAmount`} control={control} placeholder="0.00"
                isDecimal autoComplete="off" ariaLabel={`Allowed Amount, rate ${index + 1}`} bgWhite />
            </Box>
            <Box>
              <CustomLabel label="Facility Allowed" />
              <RHFInput<AddCptCodeValues> name={`payerRates.${index}.facilityAllowedAmount`} control={control}
                placeholder="Same" isDecimal autoComplete="off" ariaLabel={`Facility Allowed Amount, rate ${index + 1}`} bgWhite />
            </Box>
            <Box>
              <CustomLabel label="From Date" isRequired />
              <RHFDatePicker<AddCptCodeValues> name={`payerRates.${index}.fromDate`} control={control} />
            </Box>
            <Box>
              <CustomLabel label="End Date" isRequired />
              <RHFDatePicker<AddCptCodeValues> name={`payerRates.${index}.endDate`} control={control} />
            </Box>
            {(duplicates.has(index) || rates[index]?.payerRemoved) && (
              // Across the whole row, under its fields.
              <Box sx={{ gridColumn: '1 / -1' }}>
                {duplicates.has(index) && !errors.payerRates?.[index]?.payerId && (
                  <Typography role="alert" sx={{ fontSize: 12, color: palette.negative.main }}>{duplicates.get(index)}</Typography>
                )}
                {rates[index]?.payerRemoved && (
                  <Typography role="note" sx={{ fontSize: 12, color: palette.warning['70'] }}>
                    {rates[index].payerName || 'This payer'} is no longer in the payer list (it was re-imported). The saved
                    rate stays as it is; pick the payer again from the list to move it to the current one.
                  </Typography>
                )}
              </Box>
            )}
          </Box>
          <IconButton aria-label={`Remove payer rate ${index + 1}`} onClick={() => remove(index)}
            sx={{ alignSelf: 'flex-start', mt: 3.5, p: 0.5, color: palette.negative.main }}>
            <DeleteOutlineIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>
      ))}

      {errors.payerRates?.root?.message || errors.payerRates?.message ? (
        <Typography role="alert" sx={{ fontSize: 12, color: palette.negative.main, mb: 1 }}>
          {errors.payerRates?.root?.message ?? errors.payerRates?.message}
        </Typography>
      ) : null}

      <Box component="button" type="button" onClick={() => append(emptyPayerRate())}
        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, border: 'none', background: 'none', p: 0, cursor: 'pointer',
          color: palette.primary.main, fontSize: 13, fontWeight: 600 }}>
        <AddIcon sx={{ fontSize: 18 }} /> Add Payer Rate
      </Box>
    </Box>
  );
}
