import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { CustomButton, CustomDialog, CustomMultiAutoComplete, CustomRadio } from '../../../../components/common';
import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useIndicationSearch, useProviderOptions } from '../../../schedule';
import { toItems } from '../../constants/patient-chart-constants';
import { IMAGING_FACILITIES, IMAGING_MODALITIES, NON_VISIT_ORDER_TYPES } from '../../data/orders-mock';
import type { ImagingOrder } from '../../hooks/use-patient-imaging-orders';
import type { NonVisitOrder } from '../../hooks/use-patient-non-visit-orders';
import { useServerSubmit } from '../../hooks/use-server-submit';
import FormField from '../patient-add-components/form-field';
import {
  emptyImagingOrder,
  emptyNonVisitOrder,
  imagingOrderSchema,
  imagingOrderValues,
  nonVisitOrderSchema,
  nonVisitOrderValues,
  type ImagingOrderFormValues,
  type NonVisitOrderFormValues,
} from './order-form-schemas';
import { formGridTwoSx, vitalsDialogBodySx, vitalsDialogErrorSx, vitalsDialogFooterSx, vitalsDialogFormSx } from './patient-chart-styles';

const MODALITY_ITEMS = toItems(IMAGING_MODALITIES);
const FACILITY_ITEMS = toItems(IMAGING_FACILITIES);
const ORDER_TYPE_ITEMS = toItems(NON_VISIT_ORDER_TYPES);
const PRIORITIES = ['Routine', 'STAT'] as const;
const wide = { gridColumn: '1 / -1' };

/** Add / Edit Imaging Order: modality and body part, priority, facility, ICD indications, provider, notes. `onSave` rejects with the API error. */
export function ImagingOrderDialog({
  initial,
  saving,
  onCancel,
  onSave,
}: {
  initial?: ImagingOrder;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: ImagingOrderFormValues) => Promise<unknown>;
}) {
  const providers = useProviderOptions();
  const [search, setSearch] = useState('');
  const icd = useIndicationSearch(useDebouncedValue(search, 300));
  const { control, handleSubmit, setError } = useForm<ImagingOrderFormValues>({
    resolver: zodResolver(imagingOrderSchema),
    defaultValues: initial ? imagingOrderValues(initial) : emptyImagingOrder(),
    mode: 'onTouched',
  });
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { body_part: 'bodyPart', provider: 'providerUuid' },
    'Could not save the imaging order.',
  );

  return (
    <CustomDialog title={initial ? 'Edit Imaging Order' : 'Add Imaging Order'} open onClose={onCancel} width="34rem" overFlow="hidden">
      <Box component="form" onSubmit={submit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>
            <FormField label="Modality" required>
              <RHFSelect<ImagingOrderFormValues> enableDeselect={false} name="modality" control={control} placeholder="Select" items={MODALITY_ITEMS} />
            </FormField>
            <FormField label="Body Part / Region" required>
              <RHFInput<ImagingOrderFormValues> name="bodyPart" control={control} placeholder="e.g. Abdomen and Pelvis" />
            </FormField>
            <FormField label="Priority">
              <Controller
                name="priority"
                control={control}
                render={({ field }) => (
                  <Box role="radiogroup" aria-label="Priority" sx={{ display: 'flex', gap: 2, minHeight: 40, alignItems: 'center' }}>
                    {PRIORITIES.map((priority) => (
                      <CustomRadio
                        key={priority}
                        name="priority"
                        value={priority}
                        label={priority}
                        checked={field.value === priority}
                        onChange={() => field.onChange(priority)}
                      />
                    ))}
                  </Box>
                )}
              />
            </FormField>
            <FormField label="Facility">
              <RHFSelect<ImagingOrderFormValues> name="facility" control={control} placeholder="Select" items={FACILITY_ITEMS} />
            </FormField>
            <FormField label="Ordering Provider">
              <RHFSelect<ImagingOrderFormValues> name="providerUuid" control={control} placeholder="Select" items={providers.options} />
            </FormField>
            <FormField label="Indication" sx={wide}>
              <Controller
                name="indications"
                control={control}
                render={({ field, fieldState }) => (
                  <CustomMultiAutoComplete
                    ariaLabel="Indication"
                    options={icd.options}
                    value={field.value}
                    loading={icd.loading}
                    placeholder="Select"
                    onInputChange={setSearch}
                    onLoadMore={icd.loadMore}
                    onChange={field.onChange}
                    hasError={!!fieldState.error}
                    errorMessage={fieldState.error?.message}
                  />
                )}
              />
            </FormField>
            <FormField label="Notes" sx={wide}>
              <RHFTextArea<ImagingOrderFormValues> name="notes" control={control} placeholder="Enter note..." minRow={3} />
            </FormField>
          </Box>
          {submitError && (
            <Typography role="alert" sx={vitalsDialogErrorSx}>
              {submitError}
            </Typography>
          )}
        </Box>
        <Box sx={vitalsDialogFooterSx}>
          <CustomButton variant="outline" size="md" onClick={onCancel} disabled={saving}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit" loading={saving}>
            {initial ? 'Save' : 'Order'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

/** Add / Edit Non-Visit Order: a telephone / portal / verbal order and what was ordered. `onSave` rejects with the API error. */
export function NonVisitOrderDialog({
  initial,
  saving,
  onCancel,
  onSave,
}: {
  initial?: NonVisitOrder;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: NonVisitOrderFormValues) => Promise<unknown>;
}) {
  const providers = useProviderOptions();
  const { control, handleSubmit, setError } = useForm<NonVisitOrderFormValues>({
    resolver: zodResolver(nonVisitOrderSchema),
    defaultValues: initial ? nonVisitOrderValues(initial) : emptyNonVisitOrder(),
    mode: 'onTouched',
  });
  const { submit, submitError } = useServerSubmit(
    handleSubmit, setError, onSave,
    { order_type: 'orderType', provider: 'providerUuid' },
    'Could not save the non-visit order.',
  );

  return (
    <CustomDialog title={initial ? 'Edit Non-Visit Order' : 'Add Non-Visit Order'} open onClose={onCancel} width="34rem" overFlow="hidden">
      <Box component="form" onSubmit={submit} noValidate sx={vitalsDialogFormSx}>
        <Box sx={vitalsDialogBodySx}>
          <Box sx={formGridTwoSx}>
            <FormField label="Order Type" required>
              <RHFSelect<NonVisitOrderFormValues> enableDeselect={false} name="orderType" control={control} placeholder="Select" items={ORDER_TYPE_ITEMS} />
            </FormField>
            <FormField label="Ordering Provider">
              <RHFSelect<NonVisitOrderFormValues> name="providerUuid" control={control} placeholder="Select" items={providers.options} />
            </FormField>
            <FormField label="Description" required sx={wide}>
              <RHFTextArea<NonVisitOrderFormValues> name="description" control={control} placeholder="What was ordered and why" minRow={3} />
            </FormField>
          </Box>
          {submitError && (
            <Typography role="alert" sx={vitalsDialogErrorSx}>
              {submitError}
            </Typography>
          )}
        </Box>
        <Box sx={vitalsDialogFooterSx}>
          <CustomButton variant="outline" size="md" onClick={onCancel} disabled={saving}>
            Cancel
          </CustomButton>
          <CustomButton size="md" type="submit" loading={saving}>
            {initial ? 'Save' : 'Add'}
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}

