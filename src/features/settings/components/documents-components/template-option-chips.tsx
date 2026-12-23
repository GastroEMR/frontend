import { useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { CustomButton, CustomInput, MaterialSymbol } from '../../../../components/common';
import { optionChipRemoveSx, optionChipSx, optionChipTextSx, optionHintSx } from './template-option-chips-styles';
import { putOption } from './template-rows';

/**
 * A drop-down row's options as chips: type one and press Enter (or Add) to
 * append it, click a chip to edit it in place, × to remove it. The row still
 * stores them one per line — this is only the editor's view of that value.
 */
export default function TemplateOptionChips({
  name,
  options,
  readOnly,
  emptyHint,
  onChange,
}: {
  name: string;
  options: string[];
  readOnly: boolean;
  /** What an empty list means for this field. */
  emptyHint: string;
  onChange: (options: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setDraft('');
    setEditing(null);
    setError(null);
  };
  const submit = () => {
    const result = putOption(options, draft, editing ?? undefined);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.options !== options) onChange(result.options);
    reset();
  };
  const remove = (index: number) => {
    onChange(options.filter((_, at) => at !== index));
    if (editing === index) reset();
    else if (editing !== null && editing > index) setEditing(editing - 1);
  };

  return (
    <Box>
      {options.length === 0 ? (
        <Typography sx={optionHintSx}>{emptyHint}</Typography>
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }} aria-label="Options">
          {options.map((option, index) => (
            <Box key={option} sx={optionChipSx(editing === index)}>
              <ButtonBase
                disabled={readOnly}
                aria-label={`Edit ${option}`}
                title={option}
                onClick={() => {
                  setEditing(index);
                  setDraft(option);
                  setError(null);
                }}
                sx={optionChipTextSx}
              >
                {option}
              </ButtonBase>
              {!readOnly && (
                <ButtonBase aria-label={`Remove ${option}`} onClick={() => remove(index)} sx={optionChipRemoveSx}>
                  <MaterialSymbol name="close" size={14} />
                </ButtonBase>
              )}
            </Box>
          ))}
        </Box>
      )}
      {!readOnly && (
        // `CustomInput` takes no key handler, so Enter / Escape are caught here as they bubble.
        <Box
          sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mt: 1, maxWidth: 480 }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            } else if (event.key === 'Escape' && editing !== null) {
              reset();
            }
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CustomInput
              name={`${name}-option`}
              ariaLabel={editing === null ? 'Add option' : 'Edit option'}
              placeholder="Add option"
              value={draft}
              hasError={Boolean(error)}
              errorMessage={error ?? undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
            />
          </Box>
          <CustomButton variant="outline" onClick={submit}>
            {editing === null ? 'Add' : 'Update'}
          </CustomButton>
          {editing !== null && (
            <CustomButton variant="text" onClick={reset}>
              Cancel
            </CustomButton>
          )}
        </Box>
      )}
    </Box>
  );
}
