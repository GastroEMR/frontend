---
name: ui-styling
description: UI building and styling rules — theme palette tokens and the custom common components. Use when building or styling any UI (pages, buttons, inputs, tables, dialogs, drawers, chips, icons), choosing colors, or creating a new component.
---

# UI & styling

Material UI + the project's own component library and palette. CSS must match across the platform, so:

## Colors — palette tokens only

Colors come **only** from `src/theme/palette.ts`:

```ts
import { palette } from '../../theme/palette';   // adjust relative depth
sx={{ color: palette.neutral['80'], borderColor: palette.stroke['02'] }}
```

- Never hardcode hex values, `rgb()`, named colors, or MUI default colors (`primary.main` strings, `grey[500]`, …).
- Token shape: numeric ramps `'00'→'100'` with `main`/`dark` aliases. Key tokens: `primary['50']` (brand green, = `primary.main`), `neutral['80']` (primary text), `neutral['40']` (placeholders), `secondary['10']` (pale surface), `stroke['02'..'04']` (table/borders), `input.fill`, `negative`/`positive`/`informative`/`warning` (semantic), `categorical.*` + `swatchGrid` (user-pickable category colors only — not for UI chrome).
- If a design needs a color that has no token, add it to `palette.ts` (it feeds the MUI theme in `src/theme/index.ts`) — don't inline it.
- The codebase still carries legacy inline hexes/`rgba()` from before this rule. Don't copy them into new code, and don't mass-migrate them unless asked — fix the ones in the file you're already changing.

## Components — check `src/components/common/` first

Before building anything, look for an existing custom component; they exist so styling matches everywhere. Main barrel import:

```ts
import { CustomButton, CustomInput, DataTable, CustomDialog } from '../../components/common';
```

Workhorses: `CustomButton`, `CustomInput`, `CustomSelect`, `CustomMultiSelect`, `CustomSearchFilter`, `DataTable`, `Paginator`, `CustomDialog`, `CustomDrawer`, `ConfirmationPopUp`, `DatePickerField`, `TimePickerField`, `PillTabs`, `MaterialSymbol` (icons). Read the barrel `src/components/common/index.ts` for the full, current list.

Sub-barrel imports (deliberately not in the main barrel):
- `components/common/rhf-wrappers` — `RHFInput`, `RHFSelect`, `RHFDatePicker`, `RHFTextArea` (see `forms` skill)
- `components/common/action-menu` — `ActionMenu` / `ActionMenuItem`, the row kebab menu

## Other rules

- Raw MUI components are for layout primitives (`Box`, `Stack`, `Grid`, `Typography`); anything with project styling (buttons, inputs, dialogs, tables) uses the custom components above.
- Component-local style objects go in a sibling `*-styles.ts` file (e.g. `custom-buttons-styles.ts`), not inline blobs.
- Icons: prefer `MaterialSymbol` (webfont subset in `index.html`) for new UI. `@mui/icons-material` is already installed and widely used, so it's fine where the file you're in already uses it — but don't add a third icon package.
- Loading states: content that is being fetched shows a **skeleton shaped like the content** — `DataTable loading`, `CardSkeleton` from the barrel, or MUI `Skeleton` for one-off shapes. Never `CircularProgress`, "Loading…" text, `ListEmptyState`, or a blank area. Spinners are only for buttons (`CustomButton loading`), `CustomAutoComplete`, `UserAvatar`.
- Every create / update / delete trigger is disabled while its mutation is pending: `CustomButton loading`, `DrawerFormFooter isSaving`, `ConfirmationPopUp loading`, `StatusToggle isPending`, `ActionMenuItem disabled`. Always `await mutateAsync` before closing the dialog or toasting.
- A genuinely new reusable component goes in `src/components/common/<kebab-name>/` with a colocated test, styled from palette tokens, and exported from the barrel. Name the test `*.test.ts` — `vitest.config.ts` only includes `src/**/*.test.ts`, so a `.test.tsx` file never runs.
