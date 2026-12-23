import { PRACTICE_FIELD_SAMPLES } from '../../constants/practice-constants/print-constants';
import type { PracticeAddress, PracticeFieldKey, PracticeProfile } from '../../types';
import { usePracticeProfiles } from './practice-use-profiles';

/** One line of a street address, or empty when the profile carries none. */
const addressLine = (address: PracticeAddress | undefined) => {
  if (!address) return '';

  const parts = [address.addressLine1, address.city, address.state, address.zip]
    .map((part) => part?.trim())
    .filter(Boolean);

  return parts.join(', ');
};

/**
 * What each ticked toggle actually puts on the paper, for one practice.
 *
 * Labelled where the number would otherwise be an unexplained string of digits
 * — "NPI: 2365987458" is readable on a claim; "2365987458" alone is not.
 */
const linesFor = (profile: PracticeProfile): Partial<Record<PracticeFieldKey, string>> => {
  const physical = addressLine(profile.physicalAddress);
  const billing = addressLine(profile.billingAddress);

  return {
  practiceName: profile.name,
  address: physical && `Address: ${physical}`,
  phone: profile.contactNumber && `Phone: ${profile.contactNumber}`,
  fax: profile.faxNumber && `Fax: ${profile.faxNumber}`,
  email: profile.email && `Email: ${profile.email}`,
  website: profile.website,
  npi: profile.groupNpi && `Group NPI: ${profile.groupNpi}`,
  taxId: profile.taxId && `Tax ID: ${profile.taxId}`,
  cliaNumber: profile.cliaNumber && `CLIA: ${profile.cliaNumber}`,
  ccn: profile.cmsCertificationNumber && `CCN: ${profile.cmsCertificationNumber}`,
  placeOfService: profile.placeOfService && `Place of Service: ${profile.placeOfService}`,
  billingAddress: billing && `Billing: ${billing}`,
  contactPerson: profile.contactPerson && `Contact: ${profile.contactPerson}`,
  specialty: profile.specialty,
  /*
   * `licenseNumber` and `providerName` are absent on purpose. A licence and a
   * clinician's name belong to a person, not to the entity that bills — the
   * practice profile has neither, so both fall through to the sample below
   * rather than printing blank.
   */
  };
};

/**
 * The practice's own details, for the letterhead previews.
 *
 * These are toggles rather than free text because the values already exist on
 * the practice profile — retyping the NPI into forty headers is how forty
 * headers end up disagreeing about the NPI. Which means the preview has to read
 * the profile, or the promise is only half kept.
 *
 * Falls back to the sample line per field, not per profile: a ticked detail the
 * profile happens to leave blank should show what it *will* look like once
 * somebody fills it in. A gap where a line was ticked reads as a bug in the
 * preview rather than as a hole in the profile.
 */
export function usePracticeFieldValues(): Record<PracticeFieldKey, string> {
  const { selected } = usePracticeProfiles();

  if (!selected) return PRACTICE_FIELD_SAMPLES;

  const resolved = linesFor(selected);

  return Object.fromEntries(
    (Object.keys(PRACTICE_FIELD_SAMPLES) as PracticeFieldKey[]).map((key) => [
      key,
      resolved[key] || PRACTICE_FIELD_SAMPLES[key],
    ]),
  ) as Record<PracticeFieldKey, string>;
}
