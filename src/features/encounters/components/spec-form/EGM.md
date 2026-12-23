# spec-form

## Overview
A generic renderer for server-supplied document specs. `SpecForm` lays a `DocSpec` out as section cards inside a surrounding react-hook-form `FormProvider`; `SpecField` renders one answer control chosen by the field's `type`. Custom controls are supplied by the caller through `widgets`.

## Interface
- `SpecForm` (default), `SpecFormProps`: renders sections, visible fields, widgets, section actions and an `after` slot [spec-form.tsx:SpecForm, spec-form.tsx:SpecFormProps]
- `WidgetProps`: props a widget renderer receives (field, values, control, disabled, missing) [spec-form.tsx:WidgetProps]
- `SpecField` (default), `SpecFieldProps`: one control for text, number, textarea, select, radio, checks, check, date, time, datetime, lines [spec-field.tsx:SpecField, spec-field.tsx:SpecFieldProps]
- `FieldLabel`: label with unit and required mark, null when `label_hidden` [spec-field.tsx:FieldLabel]
- `FieldError`: red `role="alert"` message [spec-field.tsx:FieldError]

## Invariants
- A field that becomes hidden (`show_when`) and still holds an answer is reset to `emptyValue`, unless the form is disabled [spec-form.tsx:SpecForm]
- Only fields not `hidden` and passing `isVisible` render [spec-form.tsx:SpecForm]
- A widget renders once, on its first visible field [spec-form.tsx:SpecForm]
- Derived fields are disabled [spec-form.tsx:SpecForm]
- A compact section lays out inline only when it has at most one visible field [spec-form.tsx:SpecForm]
- Grid span is capped at 2 columns below `lg` [spec-form.tsx:spanOf]
- Required message: "Tick every required item" for `all_required` / `required_options`, select message for select and radio, else required [spec-form.tsx:requiredMessage]
- Radio and check show their error beneath; other controls print their own [spec-field.tsx:SpecField]
- A hint is shown under every type except `check` [spec-field.tsx:SpecField]
- Select and checks deselect only when the field is not required (select) [spec-field.tsx:Control]
- A `source` field takes options from `sourceOptions`, else none [spec-field.tsx:Control]
- `past_only` dates disable future and use `dob` as minimum [spec-field.tsx:Control]
- Dates save as `YYYY-MM-DD`, times as `HH:mm`, datetimes as ISO instants [spec-field.tsx:Control]
- Unknown `type` renders nothing [spec-field.tsx:Control]

## Side Effects
- `setValue(key, emptyValue(field), { shouldDirty: true })` on the surrounding form to clear hidden answers [spec-form.tsx:SpecForm]
- "Now" button reads the clock (`dayjs()`) [spec-field.tsx:Control]
- No network, SDK, print, navigation or storage calls.

## Verification
- Run: `npm test` (from frontend/)
