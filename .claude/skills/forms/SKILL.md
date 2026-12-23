---
name: forms
description: Form building and validation rules — react-hook-form + zod + RHF wrapper components. Use when creating or editing any form, adding validation, or working with useForm, zodResolver, or form schemas.
---

# Forms

Every form uses **react-hook-form + zod**. No uncontrolled ad-hoc state, no other validation libraries.

## Pattern

```ts
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginFormValues } from '../validation/auth-schemas';

const { control, handleSubmit } = useForm<LoginFormValues>({
  resolver: zodResolver(loginSchema),
  defaultValues: { ... },
});
```

- Fields render through the RHF wrapper components, never raw MUI inputs:
  ```ts
  import { RHFInput, RHFSelect, RHFTextArea } from '../../../../components/common/rhf-wrappers';
  <RHFInput name="email" control={control} label="Email" />
  ```
  Available: `RHFInput`, `RHFSelect`, `RHFDatePicker`, `RHFTextArea` (read `rhf-wrappers/index.ts` for the current list). Anything else — checkbox, radio, time, multi-select, file upload — uses `Controller` with the matching common component (`CustomCheckbox`, `CustomRadio`, `TimePickerField`, `CustomMultiSelect`, `CustomFileUpload`).
- Dynamic lists: `useFieldArray`; reactive values: `useWatch`. Real example with all of these: `src/features/settings/components/practice-components/location-form.tsx`.
- `useFormContext` only when a form is split across nested components under a `FormProvider`; existing forms pass `control` down as a prop — match whichever the file you're in already does.

## Schemas

- Zod schema in a sibling `<form>-schema.ts` next to the form component (settings style, e.g. `location-form-schema.ts`, `add-cpt-code-schema-master.ts`) or in the feature's `validation/` folder (auth style, `validation/auth-schemas.ts`). Follow the feature's existing convention.
- Export the inferred type next to each schema: `export type LoginFormValues = z.infer<typeof loginSchema>;`
- Schema needs runtime context (e.g. uniqueness against existing names)? Use a schema factory: `buildLocationSchema(existingNames)` in `location-form-schema.ts`.
- Server-side field errors map back via the feature's API-error helper (e.g. `settings/master-api-error.ts`).

## Messages

Every validation message is a full sentence ending in a period, American spelling. `[Field]` is the input's visible `label` in Title Case, exactly as rendered (`Mobile Phone`, `ZIP Code`).

| # | Case | Message |
|---|---|---|
| 1 | Required (blank text, unset date, empty list that must have rows) | `[Field] is required.` |
| 2 | Invalid format (phone, ZIP, email, SSN, NPI, CPT/ICD code, number, date) | `Enter a valid [Field].` |
| 3 | Selection — single select / autocomplete / radio / color | `Select a [Field].` (`an` before a vowel: `Select an Appointment Type.`) |
| 3b | Selection — multi-select / checkbox group | `Select at least one option.` |
| 3c | Selection — Yes/No radio | `Select Yes or No.` |
| 4a | Time missing | `Time is required.` (row 1 with the label `Time`; a labelled field keeps its label: `Start Time is required.`) |
| 4b | Time invalid | `Enter a valid Time.` |
| 4c | Time wrong format (typed into the picker) | `Enter the time in hh:mm AM/PM format.` |
| 4d | End before start (time **or** date) | `[End Field] must be later than [Start Field].` |
| 4e | Slot taken / outside hours / blocked | `The selected time is unavailable. Select another time.` |
| 5 | Date not allowed | `[Field] cannot be in the future.` / `[Field] cannot be in the past.` |
| 6 | Too long | `[Field] must be at most N characters.` |
| 7 | Numeric range | `[Field] must be at least N.` / `[Field] must be at most N.` / `[Field] must be between N and M.` |
| 8 | Duplicate | `[Field] already exists.` (`Role Name already exists.`) |
| 9 | Confirmation mismatch | `Passwords do not match.` |
| 10 | Business rule with no slot above (e.g. "Break must be shorter than the shift.", "Only rejected leads can be reopened.") | keep the sentence; only normalise period + spelling |
| 11 | File | `Select a [Field].` when missing; `Upload a PDF, JPEG, PNG, GIF or SVG file.` for type; `[Field] must be at most N MB.` for size |

Rule 10 is the escape hatch, not the default: if a message fits rows 1–9, use that row.

- **Never write a message literal in a schema.** Build it with `msg.*` from `src/lib/field-schemas.ts` (`msg.required(label)`, `msg.invalid(label)`, `msg.select(label)`, `msg.after(end, start)`, `msg.maxLength(label, n)`, …) or use the ready-made rules there: `required(label)`, `requiredSelect(label)`, `text(label, max)`, `requiredPhone(label)`, `optionalZip(label)`, `requiredDob(label)`, and the rest — each takes the label and derives both the required and the invalid sentence from it.
- Inline messages outside zod (a `setError`, a toast, a picker's own check) use the same builders.
- Tests assert against `msg.*` output, never a re-typed string.
