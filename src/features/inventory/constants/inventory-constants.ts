/**
 * The unit select. `unit` is free text on the backend, so this list is a
 * convenience, not a rule — it exists so the common units are spelled one way
 * rather than as `mcg`, `µg` and `ug`. Add to it freely; nothing validates
 * against it.
 */
export const MEDICATION_UNIT_OPTIONS = [
  'mg', 'mcg', 'g', 'mL', 'units', 'tablet', 'capsule', 'vial', 'ampoule',
].map((value) => ({ value, label: value }));

/**
 * `2 mg` — the number beside its unit, trailing zeros dropped.
 *
 * The API sends a decimal as a string (`"2.000"`), the repo's convention for
 * every decimal column. One definition, so the table, the sheet and the history
 * header cannot render the same vial three ways.
 */
export const formatStrength = (strength: string | null | undefined, unit: string): string => {
  if (strength === null || strength === undefined || strength === '') return unit;
  const value = Number(strength);
  return `${Number.isFinite(value) ? value : strength} ${unit}`.trim();
};

/**
 * Touch targets on a phone.
 *
 * `CustomButton` is 32–38px tall and its `sx` is plain `CSSProperties`, so it
 * cannot take a breakpoint object of its own. Applied from the toolbar instead:
 * `min-height` beats the component's inline `height`, so the buttons grow on
 * `xs` and are left alone from `sm` up.
 */
export const touchTargetSx = {
  '& button': { minHeight: { xs: 44, sm: 'auto' } },
} as const;

/**
 * Action buttons on a narrow screen.
 *
 * Two per row rather than a ragged wrap: the count sheet header carries up to
 * six, and at 375px `flex-wrap` alone leaves them in uneven rows of one and
 * three. From `sm` up they size to their own labels again.
 */
export const toolbarButtonsSx = {
  ...touchTargetSx,
  // `CustomButton` wraps its button in a div, a disabled `PermissionGate` in a span.
  '& > button, & > span, & > div:has(> button)': {
    flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
    minWidth: { xs: 0, sm: 'auto' },
  },
  '& > span > button, & > div > button, & > span > div, & > span > div > button': { width: { xs: '100%', sm: 'auto' } },
} as const;
