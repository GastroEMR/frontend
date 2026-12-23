# change-password-fields

## Purpose
Current / new / confirm password inputs shared by both portals' change-password forms.

## Interface
- Default `ChangePasswordFields({ control: Control<ChangePasswordValues> })` [change-password-fields.tsx:ChangePasswordFields]

## Invariants
- Field names are `current_password`, `new_password`, `confirm_password`, all required and password-masked [change-password-fields.tsx:ChangePasswordFields].
- Shows a notice that changing the password signs the user out everywhere [change-password-fields.tsx:ChangePasswordFields].

## Side Effects
None (form state via the caller's react-hook-form control).

## Test command
npm test
