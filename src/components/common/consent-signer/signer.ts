/** Who signs a consent — values match the backend's `SignerType` / `SignerRelationship`. */
export type SignerType = 'patient' | 'representative' | 'guardian';
export type SignerRelationship = 'spouse' | 'parent' | 'legal_guardian' | 'other' | 'poa';
export interface Signer { type: SignerType; relationship: SignerRelationship | '' }

export const SIGNER_TYPES: { value: SignerType; label: string }[] = [
  { value: 'patient', label: 'Patient' },
  { value: 'representative', label: 'Representative' },
  { value: 'guardian', label: 'Guardian' },
];

/** What the dropdown offers. 'poa' stays in the type for old signatures but is no longer pickable. */
export const SIGNER_RELATIONSHIPS: { value: SignerRelationship; label: string }[] = [
  { value: 'spouse', label: 'Spouse' },
  { value: 'parent', label: 'Parent' },
  { value: 'legal_guardian', label: 'Legal Guardian' },
  { value: 'other', label: 'Other' },
];

/** Printouts still read old POA rows, so the label lookup keeps it. */
const RELATIONSHIP_LABELS = [...SIGNER_RELATIONSHIPS, { value: 'poa', label: 'POA' }];

/** A patient under 18 starts on Guardian, anyone else on Patient. */
export const initialSigner = (isMinor: boolean): Signer => ({ type: isMinor ? 'guardian' : 'patient', relationship: '' });

/** The patient needs no relationship; a representative or guardian must pick one before the signature can be filed. */
export const signerReady = (signer: Signer) => signer.type === 'patient' || Boolean(signer.relationship);

/** What the API takes: no relationship for the patient. */
export const signerRelationship = (signer: Signer) => (signer.type === 'patient' ? '' : signer.relationship);

/** "Signed by: Guardian (Parent)" for the screens and the printouts; the signer's typed name sits beside it. */
export const signedByLabel = (type?: string | null, relationship?: string | null) => {
  const who = SIGNER_TYPES.find((t) => t.value === type)?.label ?? 'Patient';
  const how = RELATIONSHIP_LABELS.find((r) => r.value === relationship)?.label;
  return `Signed by: ${who}${how ? ` (${how})` : ''}`;
};
