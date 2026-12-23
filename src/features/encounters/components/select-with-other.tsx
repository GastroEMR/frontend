import { useState } from 'react';
import { Box } from '@mui/material';
import { CustomInput, CustomSelect } from '../../../components/common';

interface Item { value: string; label: string }

interface SelectWithOtherProps {
  name: string;
  value: string;
  items: Item[];
  /** The option that opens the typed box ("Other"); omitted, a free-text list always offers the box ("Or type another"). */
  other?: string;
  placeholder: string;
  /** What the box asks for ("Specify other dentition"). */
  typedPlaceholder: string;
  disabled?: boolean;
  hasError?: boolean;
  errorMessage?: string;
  searchable?: boolean;
  ariaLabel: string;
  /** `change`: every keystroke is the answer (a form field); `blur`: the typed text is filed once the box is left (a saved report). */
  commitTyped: 'change' | 'blur';
  onChange: (value: string) => void;
  maxLength?: number;
  /** The clearing "None" row; off for a required answer. */
  enableDeselect?: boolean;
}

/**
 * A select that also takes an answer off its list (the design's "Other → typed name"): picking the `other` option
 * opens a box, and a typed answer reads as that option in the select with its text in the box — also when the
 * answer is only being viewed. The documents and the report both use it, so the rule is written once.
 */
export default function SelectWithOther({
  name, value, items, other, placeholder, typedPlaceholder, disabled, hasError, errorMessage, searchable, ariaLabel, commitTyped, onChange, maxLength, enableDeselect,
}: SelectWithOtherProps) {
  const onList = items.some((i) => i.value === value);
  const typedAnswer = Boolean(value) && !onList;
  // With no `other` option, a typed answer is listed as itself so the select can show it.
  const shownItems = typedAnswer && !other ? [...items, { value, label: value }] : items;
  const shown = typedAnswer && other ? other : value;
  const showTyped = !other || value === other || typedAnswer;
  // The text being typed before it is filed (`commitTyped: 'blur'`); otherwise the box shows the answer itself.
  const [draft, setDraft] = useState<string | null>(null);
  const typed = draft ?? (onList ? '' : value);

  const type = (text: string) => {
    // Emptying the box goes back to the `other` option, so the box stays open while it is retyped.
    if (commitTyped === 'change') onChange(text || (other ?? ''));
    else setDraft(text);
  };
  const leave = () => {
    if (commitTyped !== 'blur' || draft === null) return;
    const next = draft.trim() || (other ?? '');
    setDraft(null);
    if (next !== value) onChange(next);
  };

  return (
    <Box>
      <CustomSelect
        name={name} placeholder={placeholder} value={shown} items={shownItems} isDisabled={disabled} hasError={hasError} errorMessage={errorMessage}
        bgWhite searchable={searchable} ariaLabel={ariaLabel} enableDeselect={enableDeselect} onChange={(e) => { setDraft(null); onChange(e.target.value); }}
      />
      {showTyped && (!disabled || typedAnswer) && (
        <Box sx={{ mt: 0.75 }}>
          <CustomInput
            name={`${name}-typed`} placeholder={typedPlaceholder} value={typed} maxLength={maxLength} disableField={disabled}
            bgWhite onChange={(e) => type(e.target.value)} onBlur={leave} ariaLabel={`${ariaLabel}, typed`}
          />
        </Box>
      )}
    </Box>
  );
}
