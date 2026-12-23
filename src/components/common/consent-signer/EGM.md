# consent-signer

## Purpose
"Signed by" relationship dropdown for who signs a consent for a minor, plus signer model helpers.

## Interface
- Default `ConsentSigner({ value: Signer, onChange, disabled?, size? })` [consent-signer.tsx:ConsentSigner]
- Types `SignerType`, `SignerRelationship`, `Signer`; consts `SIGNER_TYPES`, `SIGNER_RELATIONSHIPS`; fns `initialSigner(isMinor)`, `signerReady(signer)`, `signerRelationship(signer)`, `signedByLabel(type, relationship)` [signer.ts]

## Invariants
- Picking a relationship always sets `type: 'guardian'` [consent-signer.tsx:ConsentSigner].
- Values match backend `SignerType`/`SignerRelationship`; 'poa' is typed and labelled for old rows but not offered in the dropdown [signer.ts:SIGNER_RELATIONSHIPS].
- Minors start as guardian, others as patient [signer.ts:initialSigner].
- `signerReady` is true for patient or any signer with a relationship; patient sends '' relationship to the API [signer.ts:signerReady, signerRelationship].
- `signedByLabel` defaults to "Patient" for unknown type [signer.ts:signedByLabel].

## Side Effects
None

## Test command
npm test
