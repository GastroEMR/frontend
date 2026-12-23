import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box } from '@mui/material';
import PortalFormDrawer from './portal-form-drawer';
import { CustomCheckbox } from '../../../../components/common/custom-checkbox/custom-checkbox';
import CustomSelect from '../../../../components/common/custom-select/custom-select';
import { RHFDatePicker, RHFInput, RHFSelect } from '../../../../components/common/rhf-wrappers';
import type { CoverageOrderEnum, RelationshipToInsuredEnum } from '../../../../sdk/schemas';
import type { PatientMeInsurance } from '../../../../sdk/schemas';
import { getPatientPortalProfileInsurancesCardRetrieveUrl } from '../../../../sdk/patient-portal';
import { useAddInsurance, useEditInsurance, usePayerOptions } from '../hooks/use-patient-profile';
import { addInsuranceSchema, type AddInsuranceValues } from '../validation/profile-schemas';
import { MAX_IMAGE_LABEL } from '../../../../lib/image-file';
import { readPendingImage } from '../../../../lib/pending-image';
import { toSelectItems } from '../../../../lib/select-options';
import { OTHER_PAYER, OTHER_PAYER_OPTION, allPayerTypes } from '../../../../lib/payer-options';
import { US_STATE_OPTIONS, stateName } from '../../../../lib/us-states';
import DrawerField from './drawer-field';
import FormSection, { SectionGrid } from './form-section';
import { CustomAutoComplete, InsuranceCardSlot } from '../../../../components/common';

const COVERAGE_ORDERS = [
  { value: 'PRIMARY', label: 'Primary' },
  { value: 'SECONDARY', label: 'Secondary' },
  { value: 'TERTIARY', label: 'Tertiary' },
];

const RELATIONSHIPS = [
  { value: 'SELF', label: 'Self' },
  { value: 'SPOUSE', label: 'Spouse' },
  { value: 'CHILD', label: 'Child' },
  { value: 'OTHER', label: 'Other' },
];

const SEXES = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
];

/**
 * Add / Edit Insurance.
 *
 * THE SHAPE IS THE EDIT PROFILE DRAWER'S — and through it the registration
 * form's: a titled card per subject (the policy, the subscriber, the card
 * photographs), a reflowing field grid, and `DrawerField` rather than a
 * hand-paired label.
 *
 * ⚠ ONE DELIBERATE DEVIATION FROM THE MOCKUP: Insurance Name is a SELECT, not
 * a text box. `payer` is a foreign key to the row a claim is actually sent to,
 * so a free-typed "BCBS" would either create a junk master row from patient
 * input or record an insurer nobody can bill. Picking from the practice's list
 * is also the kinder ask — nobody has to guess whether their card says
 * "Blue Cross" or "BCBS ND".
 *
 * The subscriber fields appear only when the subscriber is not you: four boxes
 * that are blank on almost every policy are four boxes worth hiding, and the
 * backend applies the same rule.
 *
 * ADD AND EDIT ARE THE SAME DRAWER. Passing a `policy` prefills it and points
 * the submit at PATCH; omitting it is the add case. One form rather than two
 * near-identical ones, because a field added to the add form and forgotten on
 * the edit form is a field a patient can set and never correct.
 */
export default function AddInsuranceDialog({
  open,
  onClose,
  policy,
  onSaved,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  /** Present when editing an existing policy. */
  policy?: PatientMeInsurance;
  /** Toasted by the page — this drawer closes on success and would take its own snackbar with it. */
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const isEditing = Boolean(policy);

  const { control, handleSubmit, reset, setValue } = useForm<AddInsuranceValues>({
    resolver: zodResolver(addInsuranceSchema),
    // Read once, when the drawer mounts. The page only mounts it with a
    // policy in hand, so these are never a snapshot of `undefined`.
    defaultValues: {
      payer_uuid: policy?.payer_uuid ?? (policy?.other_payer_name ? OTHER_PAYER : ''),
      other_payer_id: policy?.other_payer_id ?? '',
      other_payer_name: policy?.other_payer_name ?? '',
      coverage_order: policy?.coverage_order ?? 'PRIMARY',
      insurance_type: policy?.insurance_type ?? '',
      member_id: policy?.member_id ?? '',
      insurance_plan: policy?.insurance_plan ?? '',
      insured_group_name: policy?.insured_group_name ?? '',
      group_number: policy?.group_number ?? '',
      effective_start: policy?.effective_start ?? '',
      effective_end: policy?.effective_end ?? '',
      relationship_to_insured: policy?.relationship_to_insured ?? 'SELF',
      relationship_other: policy?.relationship_other ?? '',
      subscriber_first_name: policy?.subscriber_first_name ?? '',
      subscriber_last_name: policy?.subscriber_last_name ?? '',
      subscriber_dob: policy?.subscriber_dob ?? '',
      subscriber_sex: policy?.subscriber_sex ?? '',
      subscriber_same_address: policy?.subscriber_same_address ?? true,
      subscriber_line1: policy?.subscriber_line1 ?? '',
      subscriber_line2: policy?.subscriber_line2 ?? '',
      subscriber_city: policy?.subscriber_city ?? '',
      // 'ND' from an older row → 'North Dakota', the option the select holds.
      subscriber_state: stateName(policy?.subscriber_state),
      subscriber_zip: policy?.subscriber_zip ?? '',
      card_front_url: policy?.card_front_url ?? '',
      card_back_url: policy?.card_back_url ?? '',
    },
  });

  const insuranceType = useWatch({ control, name: 'insurance_type' });
  const isOther = useWatch({ control, name: 'payer_uuid' }) === OTHER_PAYER;
  const relationship = useWatch({ control, name: 'relationship_to_insured' });
  const sameAddress = useWatch({ control, name: 'subscriber_same_address' });
  const isSelf = relationship === 'SELF';

  /*
   * TYPE FIRST, THEN NAME. The insurer search is narrowed to the chosen type,
   * so a patient who knows they are on Medicare picks that and searches only
   * Medicare insurers. The master is thousands of rows, so the name is typed
   * and searched on the server rather than listed.
   *
   * With no type chosen every type is searched — the type is a narrowing aid,
   * not a gate. The stored type stays selectable even if it is not one of the
   * listed ones — otherwise Edit opens on a blank select and saves the blank.
   */
  const types = allPayerTypes(insuranceType);
  const [payerSearch, setPayerSearch] = useState('');
  const payers = usePayerOptions(payerSearch, insuranceType);

  const done = () => {
    reset();
    onClose();
    onSaved();
  };
  const addMutation = useAddInsurance(done, onError);
  const editMutation = useEditInsurance(done, onError);

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = handleSubmit(async (values) => {
    /*
     * The photographs become bytes only HERE, at save — the slots handed the
     * form `blob:` previews, which render instantly and cost no network.
     * `readPendingImage` passes an already-stored bucket URL straight back,
     * so editing a policy does not re-upload a card that has not changed.
     * Both in one `Promise.all`: two sequential reads of a local blob is two
     * waits for no reason.
     */
    let cardFront: string;
    let cardBack: string;
    try {
      [cardFront, cardBack] = await Promise.all([
        readPendingImage(values.card_front_url),
        readPendingImage(values.card_back_url),
      ]);
    } catch {
      onError('That image could not be read. Try choosing it again.');
      return;
    }

    const other = values.payer_uuid === OTHER_PAYER;
    const data = {
      ...values,
      // "Other" sends no payer, just the typed one; a listed insurer clears it.
      payer_uuid: other ? null : values.payer_uuid,
      other_payer_id: other ? values.other_payer_id : '',
      other_payer_name: other ? values.other_payer_name : '',
      // Not asked when the subscriber is you, or lives with you: cleared so a
      // stale answer never outlives the tick that made it moot.
      ...(values.relationship_to_insured !== 'OTHER' && { relationship_other: '' }),
      ...((isSelf || values.subscriber_same_address) && {
        subscriber_same_address: true,
        subscriber_line1: '', subscriber_line2: '', subscriber_city: '',
        subscriber_state: '', subscriber_zip: '',
      }),
      card_front_url: cardFront,
      card_back_url: cardBack,
      // The two enum fields are plain strings in the schema — a zod enum
      // would duplicate a list the API already owns — so they are narrowed
      // here. An unknown value is a 400 from the serializer either way.
      coverage_order: values.coverage_order as CoverageOrderEnum,
      relationship_to_insured: values.relationship_to_insured as RelationshipToInsuredEnum,
      // Blank dates must go as null, not '': the API's DateFields reject an
      // empty string, and "not set" is what the patient meant.
      effective_start: values.effective_start || null,
      effective_end: values.effective_end || null,
      subscriber_dob: values.subscriber_dob || null,
    };

    if (policy) {
      editMutation.mutate({ policyUuid: policy.uuid, data });
    } else {
      addMutation.mutate({ data });
    }
  });

  return (
    <PortalFormDrawer
      open={open}
      title={isEditing ? 'Edit Insurance' : 'Add Insurance'}
      onClose={close}
      onSubmit={onSubmit}
      submitLabel={isEditing ? 'Save Changes' : 'Add Insurance'}
      isSubmitting={addMutation.isPending || editMutation.isPending}
      width={{ xs: '100vw', sm: '90vw', md: '760px' }}
    >
      <FormSection title="Insurance details" icon="assignment">
        <SectionGrid>
          <DrawerField label="Coverage Order">
            <RHFSelect<AddInsuranceValues>
              name="coverage_order"
              control={control}
              placeholder="Select"
              items={COVERAGE_ORDERS}
              bgWhite
            />
          </DrawerField>
          <DrawerField label="Insurance Type">
            {/*
              A bare `Controller` rather than `RHFSelect`, for the one field
              that has to do something to ANOTHER field when it changes:
              choosing a type must clear the insurer, or a name picked under
              the old type stays in form state while vanishing from the
              narrowed list below — submitting the wrong insurer, invisibly.
              Not a `useEffect` on the watched value: that is a setState in an
              effect, which this repo's lint rules refuse.
            */}
            <Controller
              name="insurance_type"
              control={control}
              render={({ field, fieldState }) => (
                <CustomSelect
                  name="insurance_type"
                  placeholder="Select"
                  items={types.map((type) => ({ value: type, label: type }))}
                  value={field.value ?? ''}
                  onChange={(event) => {
                    field.onChange(event.target.value);
                    // "Other" is under every type; a listed insurer is not.
                    if (!isOther) setValue('payer_uuid', '');
                    setPayerSearch('');
                  }}
                  hasError={!!fieldState.error}
                  errorMessage={fieldState.error?.message}
                  bgWhite
                />
              )}
            />
          </DrawerField>
          <DrawerField label="Insurance Name" required>
            {/* Remounted on a type change, so the old pick is gone. The policy's
                own insurer is named up front even when no search has found it
                (or it has since been retired) — Edit must not open on a blank
                required field. */}
            <Controller
              name="payer_uuid"
              control={control}
              render={({ field, fieldState }) => (
                <CustomAutoComplete
                  key={insuranceType}
                  options={[...payers.options, OTHER_PAYER_OPTION]}
                  value={field.value}
                  initialOption={policy?.payer_uuid && field.value === policy.payer_uuid
                    ? { key: policy.payer_uuid, value: policy.insurance_name }
                    : null}
                  onChange={field.onChange}
                  onInputChange={setPayerSearch}
                  loading={payers.loading}
                  placeholder="Select"
                  noOptionsText={insuranceType ? 'No insurers of that type match' : 'No insurers match'}
                  ariaLabel="Insurance Name"
                  hasError={!!fieldState.error}
                  errorMessage={fieldState.error?.message}
                />
              )}
            />
          </DrawerField>
          {/* Not in the list: the card's Payer ID and name, typed. Stored on
              this policy only — never added to the practice's payer list. */}
          {isOther && (
            <>
              <DrawerField label="Payer ID" required>
                <RHFInput<AddInsuranceValues> name="other_payer_id" control={control} placeholder="Enter payer ID" maxLength={64} bgWhite />
              </DrawerField>
              <DrawerField label="Payer Name" required>
                <RHFInput<AddInsuranceValues> name="other_payer_name" control={control} placeholder="Enter payer name" maxLength={120} bgWhite />
              </DrawerField>
            </>
          )}
          <DrawerField label="Member ID" required>
            <RHFInput<AddInsuranceValues>
              name="member_id" control={control} placeholder="Enter member ID" bgWhite
            />
          </DrawerField>
          <DrawerField label="Insurance Plan">
            <RHFInput<AddInsuranceValues>
              name="insurance_plan" control={control} placeholder="Enter plan name" bgWhite
            />
          </DrawerField>
          <DrawerField label="Insured Group Name">
            <RHFInput<AddInsuranceValues>
              name="insured_group_name" control={control} placeholder="Enter group name" bgWhite
            />
          </DrawerField>
          <DrawerField label="Group Number">
            <RHFInput<AddInsuranceValues>
              name="group_number" control={control} placeholder="Enter group number" bgWhite
            />
          </DrawerField>
          <DrawerField label="Effective Start Date">
            <RHFDatePicker<AddInsuranceValues> name="effective_start" control={control} />
          </DrawerField>
          <DrawerField label="Effective End Date">
            <RHFDatePicker<AddInsuranceValues> name="effective_end" control={control} />
          </DrawerField>
        </SectionGrid>
      </FormSection>

      <FormSection
        title="Subscriber"
        icon="person"
        tone="info"
        note="The person the policy is held by. Choose Self if that is you."
      >
        <SectionGrid>
          <DrawerField label="Patient Relationship To Insured">
            <RHFSelect<AddInsuranceValues>
              name="relationship_to_insured"
              control={control}
              placeholder="Select"
              items={RELATIONSHIPS}
              bgWhite
            />
          </DrawerField>

          {/* "Other" with no WHICH is an answer no claim can be built on. */}
          {relationship === 'OTHER' && (
            <DrawerField label="State the relationship" required>
              <RHFInput<AddInsuranceValues>
                name="relationship_other" control={control} placeholder="Enter relationship" bgWhite
              />
            </DrawerField>
          )}

          {/* Only when the subscriber is somebody else — see the header. */}
          {!isSelf && (
            <>
              <DrawerField label="Subscriber First Name" required>
                <RHFInput<AddInsuranceValues>
                  name="subscriber_first_name" control={control} placeholder="Enter first name" bgWhite
                />
              </DrawerField>
              <DrawerField label="Subscriber Last Name" required>
                <RHFInput<AddInsuranceValues>
                  name="subscriber_last_name" control={control} placeholder="Enter last name" bgWhite
                />
              </DrawerField>
              <DrawerField label="Subscriber Date of Birth">
                <RHFDatePicker<AddInsuranceValues> name="subscriber_dob" control={control} />
              </DrawerField>
              <DrawerField label="Subscriber Sex">
                <RHFSelect<AddInsuranceValues>
                  name="subscriber_sex"
                  control={control}
                  placeholder="Select"
                  items={SEXES}
                  bgWhite
                />
              </DrawerField>
            </>
          )}
        </SectionGrid>

        {!isSelf && (
          <Box sx={{ mt: 2 }}>
            <CustomCheckbox
              checked={sameAddress}
              onChange={(checked) => setValue('subscriber_same_address', checked)}
              label="Subscriber address same as patient"
              size="sm"
            />
          </Box>
        )}

        {/* Unticking the box is a question, answered directly under it. */}
        {!isSelf && !sameAddress && (
          <Box sx={{ mt: 2 }}>
            <SectionGrid>
              <DrawerField label="Street Address" required sx={{ gridColumn: '1 / -1' }}>
                <RHFInput<AddInsuranceValues>
                  name="subscriber_line1" control={control} placeholder="Street Address" bgWhite
                />
              </DrawerField>
              <DrawerField label="Apartment / Suite" sx={{ gridColumn: '1 / -1' }}>
                <RHFInput<AddInsuranceValues>
                  name="subscriber_line2" control={control} placeholder="Apt, Suite, Unit (Optional)" bgWhite
                />
              </DrawerField>
              <DrawerField label="City" required>
                <RHFInput<AddInsuranceValues>
                  name="subscriber_city" control={control} placeholder="Enter city" bgWhite
                />
              </DrawerField>
              <DrawerField label="State" required>
                <RHFSelect<AddInsuranceValues> enableDeselect={false}
                  name="subscriber_state"
                  control={control}
                  placeholder="Select"
                  searchable
                  items={toSelectItems(US_STATE_OPTIONS)}
                  bgWhite
                />
              </DrawerField>
              <DrawerField label="ZIP Code" required>
                <RHFInput<AddInsuranceValues>
                  name="subscriber_zip" control={control} placeholder="00000" zipCode bgWhite
                />
              </DrawerField>
            </SectionGrid>
          </Box>
        )}
      </FormSection>

      <FormSection
        title="Insurance card"
        icon="image"
        note={`A clear photo of each side. PNG, JPG or WEBP, up to ${MAX_IMAGE_LABEL} each.`}
      >
        <Box
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}
        >
          {/* The same component the Insurance tab renders read-only — given an
              `onChange` it becomes the picker. One look for the photo you choose
              and the photo you are later shown. */}
          <Controller
            name="card_front_url"
            control={control}
            render={({ field }) => (
              <InsuranceCardSlot
                side="front"
                url={field.value}
                onChange={field.onChange}
                path={policy ? getPatientPortalProfileInsurancesCardRetrieveUrl(policy.uuid, 'front') : undefined}
              />
            )}
          />
          <Controller
            name="card_back_url"
            control={control}
            render={({ field }) => (
              <InsuranceCardSlot
                side="back"
                url={field.value}
                onChange={field.onChange}
                path={policy ? getPatientPortalProfileInsurancesCardRetrieveUrl(policy.uuid, 'back') : undefined}
              />
            )}
          />
        </Box>
      </FormSection>
    </PortalFormDrawer>
  );
}
