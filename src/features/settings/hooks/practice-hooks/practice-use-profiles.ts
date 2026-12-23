import { useState } from 'react';
import {
  getSettingsPracticeProfilesListQueryKey,
  useSettingsPracticeProfilesList,
  useSettingsPracticeProfilesPartialUpdate,
} from '../../../../sdk/settings-practice-profiles';
import type { Practice as ApiPractice } from '../../../../sdk/schemas';
import { useInvalidatingMutation } from '../../../../hooks/use-invalidating-mutation';
import type {
  OfficeHours,
  PracticeAddress,
  PracticeIdQualifier,
  PracticeProfile,
} from '../../types';

/** What the edit drawer hands back — everything except the profile's identity. */
export type PracticeProfileDraft = Omit<PracticeProfile, 'id' | 'shortName' | 'kind'>;

/** The writable half of the API's record — what `PATCH` accepts. */
type ApiPracticeBody = Omit<
  ApiPractice,
  'uuid' | 'short_name' | 'kind' | 'appointment_type_count' | 'created_at' | 'updated_at'
>;

/**
 * One API row -> the feature's own shape.
 *
 * The two repeating lists arrive as `unknown[]` — drf-spectacular has no item
 * schema for a `JSONField` — so each is asserted back to the row type the form
 * wrote. The shapes are pinned by the backend's own tests, which reject a row
 * with a missing or unexpected key.
 */
export const fromApiPractice = (row: ApiPractice): PracticeProfile => ({
  id: row.uuid,
  shortName: row.short_name,
  kind: row.kind,
  name: row.name,
  specialty: row.specialty ?? '',
  logoUrl: row.logo_url ?? '',
  groupNpi: row.group_npi ?? '',
  website: row.website ?? '',
  contactNumber: row.contact_number ?? '',
  faxNumber: row.fax_number ?? '',
  email: row.email ?? '',
  contactPerson: row.contact_person ?? '',
  timeZone: row.time_zone ?? '',
  ehrSystem: row.ehr_system ?? '',
  information: row.information ?? '',
  appointmentTypeCount: row.appointment_type_count,
  physicalAddress: {
    addressLine1: row.address_line1 ?? '',
    addressLine2: row.address_line2 ?? '',
    city: row.city ?? '',
    state: row.state ?? '',
    zip: row.zip_code ?? '',
  },
  billingAddress: {
    addressLine1: row.billing_address_line1 ?? '',
    addressLine2: row.billing_address_line2 ?? '',
    city: row.billing_city ?? '',
    state: row.billing_state ?? '',
    zip: row.billing_zip_code ?? '',
  },
  billingSameAsPhysical: row.billing_same_as_physical ?? false,
  idQualifiers: (row.id_qualifiers ?? []) as PracticeIdQualifier[],
  officeHours: (row.office_hours ?? []) as OfficeHours[],
  billingType: row.billing_type ?? '',
  claimForm: row.claim_form ?? '',
  placeOfService: row.place_of_service ?? '',
  feeSchedule: row.fee_schedule ?? '',
  taxonomyCode: row.taxonomy_code ?? '',
  taxId: row.tax_id ?? '',
  taxIdType: row.tax_id_type ?? 'E',
  cmsCertificationNumber: row.cms_certification_number ?? '',
  cliaNumber: row.clia_number ?? '',
  acceptsAssignment: row.accepts_assignment ?? true,
});

/** The address half of the body, under whichever prefix the column set uses. */
const addressFields = (address: PracticeAddress) => ({
  line1: address.addressLine1.trim(),
  line2: address.addressLine2 ?? '',
  city: address.city.trim(),
  state: address.state,
  zip: address.zip.trim(),
});

/** Form values -> the API body. The drawer stays API-ignorant. */
export const toApiPractice = (draft: PracticeProfileDraft): ApiPracticeBody => {
  const physical = addressFields(draft.physicalAddress);
  const billing = addressFields(draft.billingAddress);

  return {
    name: draft.name.trim(),
    specialty: draft.specialty,
    logo_url: draft.logoUrl ?? '',
    group_npi: draft.groupNpi.trim(),
    website: draft.website.trim(),
    contact_number: draft.contactNumber.trim(),
    fax_number: draft.faxNumber.trim(),
    email: draft.email.trim(),
    contact_person: draft.contactPerson.trim(),
    time_zone: draft.timeZone,
    ehr_system: draft.ehrSystem,
    information: draft.information.trim(),

    address_line1: physical.line1,
    address_line2: physical.line2,
    city: physical.city,
    state: physical.state,
    zip_code: physical.zip,

    billing_same_as_physical: draft.billingSameAsPhysical,
    billing_address_line1: billing.line1,
    billing_address_line2: billing.line2,
    billing_city: billing.city,
    billing_state: billing.state,
    billing_zip_code: billing.zip,

    id_qualifiers: draft.idQualifiers,
    office_hours: draft.officeHours,

    billing_type: draft.billingType,
    claim_form: draft.claimForm,
    // The API types this as an enum; the form's options are built from the same
    // vocabulary, so asserting against `ApiPractice` beats importing the
    // generated enum — a value added on the backend needs no change here.
    place_of_service: draft.placeOfService as ApiPractice['place_of_service'],
    fee_schedule: draft.feeSchedule,
    taxonomy_code: draft.taxonomyCode,
    tax_id: draft.taxId,
    tax_id_type: draft.taxIdType as ApiPractice['tax_id_type'],
    cms_certification_number: draft.cmsCertificationNumber,
    clia_number: draft.cliaNumber,
    accepts_assignment: draft.acceptsAssignment,
  };
};

/**
 * Owns the practice profiles and which one is being viewed.
 *
 * Server-backed. The list is unpaginated on purpose — a practice bills as a
 * handful of entities and the switcher draws a card for each, so there is no
 * page to ask for.
 */
export function usePracticeProfiles() {
  const listQuery = useSettingsPracticeProfilesList();
  const updateProfile = useInvalidatingMutation(
    useSettingsPracticeProfilesPartialUpdate,
    getSettingsPracticeProfilesListQueryKey(),
  );

  const profiles = (listQuery.data?.data ?? []).map(fromApiPractice);

  /*
   * The selection is held as an id, not as the record. Holding the record would
   * leave the view showing a stale copy the moment a save refetches the list —
   * looking it up on every render means the switcher and the panel cannot
   * disagree. Empty until the reader picks one, so the first row wins by
   * default without an effect to set it once the fetch lands.
   */
  const [selectedId, setSelectedId] = useState('');

  const selected =
    profiles.find((profile) => profile.id === selectedId) ?? profiles[0] ?? null;

  /**
   * Save the drawer's draft against whichever profile is on screen.
   *
   * `PATCH`, not `PUT`: the drawer collects most of the record but not all of
   * it, and the fields it never shows are the ones a claim is filed under.
   * Resolves to the API's own sentence; rejects so the drawer can stay open.
   */
  const handleSave = async (draft: PracticeProfileDraft) => {
    if (!selected) return;
    await updateProfile.mutateAsync({ uuid: selected.id, data: toApiPractice(draft) });
  };

  return {
    profiles,
    selected,
    selectedId: selected?.id ?? '',
    setSelectedId,
    handleSave,
    isLoading: listQuery.isLoading,
  };
}
