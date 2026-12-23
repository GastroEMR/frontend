# validation

## Overview
Zod schemas for the portal's write forms: Edit Profile, Add/Edit Insurance, Change Password (re-exported) and Add/Edit Card. They give client-side feedback before a request; the backend re-validates.

## Interface
- [profile-schemas.ts:editProfileSchema] Edit Profile form schema.
- [profile-schemas.ts:EditProfileValues] Inferred type of that schema.
- [profile-schemas.ts:addInsuranceSchema] Add/Edit Insurance form schema.
- [profile-schemas.ts:AddInsuranceValues] Inferred type of that schema.
- [profile-schemas.ts:changePasswordSchema] Re-export from `lib/change-password-schema`.
- [profile-schemas.ts:ChangePasswordValues] Re-exported type.
- [profile-schemas.ts:addCardSchema] Card schema requiring a valid card number.
- [profile-schemas.ts:editCardSchema] Card schema where the number is not required.
- [profile-schemas.ts:AddCardValues] Inferred type of the card schema.

## Invariants
- Mobile phone, street, city, state and ZIP are required on Edit Profile. [profile-schemas.ts:editProfileSchema]
- Emergency contact is all-or-nothing: if any part is filled, first name, last name, relationship and phone are required. [profile-schemas.ts:editProfileSchema]
- Insurance requires payer, member ID, coverage order and relationship. [profile-schemas.ts:addInsuranceSchema]
- Effective end date may not precede the start date. [profile-schemas.ts:addInsuranceSchema]
- When the payer is `OTHER_PAYER`, payer ID and name are required. [profile-schemas.ts:addInsuranceSchema]
- Relationship `OTHER` requires a stated relationship. [profile-schemas.ts:addInsuranceSchema]
- A non-SELF relationship requires subscriber first and last name; unticking same-address also requires street, city, state and ZIP. [profile-schemas.ts:addInsuranceSchema]
- Cardholder name is required; card number and expiry go through `refineCard`, with the number required only for add. [profile-schemas.ts:addCardSchema] [profile-schemas.ts:editCardSchema]

## Side Effects
None

## Verification
- Run `npm test` from frontend/.
