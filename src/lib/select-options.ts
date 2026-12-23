/** Shared shape for CustomSelect items. */
export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Turn a plain list of option strings into CustomSelect items (value = label).
 * Single home for the helper that was previously copy-pasted per form/dialog.
 */
export const toSelectItems = (options: readonly string[]): SelectOption[] =>
  options.map((option) => ({ value: option, label: option }));
