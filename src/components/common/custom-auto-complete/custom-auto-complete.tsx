import { useState, type UIEvent } from 'react';
import { Autocomplete, Box, CircularProgress, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import { palette } from '../../../theme/palette';

/** Start the next page this far (px) before the list's end, so it is there by the time it is reached. */
export const LOAD_MORE_EDGE = 48;

export interface AutoCompleteOption {
  /** The value handed back on pick (a uuid). */
  key: string;
  /** The label shown. */
  value: string;
  /** Starred in the master — listed first, marked with a gold star. */
  favorite?: boolean;
  /** What a pick reads as once chosen (a bare code); the list still shows `value`. */
  chip?: string;
  /** Listed but greyed out and not pickable (e.g. a code already on the form). */
  disabled?: boolean;
}

export interface CustomAutoCompleteProps {
  options: AutoCompleteOption[];
  /** Selected option key, or '' for none. */
  value: string;
  /** The option behind a `value` the caller already had before any search (an edit form). */
  initialOption?: AutoCompleteOption | null;
  onChange: (key: string) => void;
  /** Fired as the user types — the caller runs the search. */
  onInputChange: (text: string) => void;
  loading?: boolean;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  errorMessage?: string;
  ariaLabel?: string;
  /** Shown when the search matches nothing. */
  noOptionsText?: string;
  /** Scrolling near the list's end asks for the next page. */
  onLoadMore?: () => void;
}

/**
 * A server-driven typeahead: the caller owns the option list (from a search
 * query) and this only renders it — MUI's own client-side filtering is off so
 * the server's matches are shown as they came.
 */
export default function CustomAutoComplete({
  options,
  value,
  onChange,
  onInputChange,
  loading = false,
  placeholder = 'Select',
  disabled = false,
  hasError = false,
  errorMessage,
  ariaLabel,
  initialOption = null,
  noOptionsText = 'No patients match',
  onLoadMore,
}: CustomAutoCompleteProps) {
  // The pick stays labelled after the search that found it moves on.
  const [pinned, setPinned] = useState<AutoCompleteOption | null>(initialOption);
  const shown = pinned && !options.some((o) => o.key === pinned.key) ? [pinned, ...options] : options;
  const selected = shown.find((option) => option.key === value) ?? null;
  return (
    <Box>
      <Autocomplete
        options={shown}
        value={selected}
        disabled={disabled}
        loading={loading}
        filterOptions={(x) => x}
        getOptionLabel={(option) => option.value}
        isOptionEqualToValue={(a, b) => a.key === b.key}
        getOptionDisabled={(option) => !!option.disabled}
        onChange={(_, next) => { setPinned(next); onChange(next?.key ?? ''); }}
        onInputChange={(_, text, reason) => {
          if (reason === 'input') onInputChange(text);
          if (reason === 'clear') onInputChange('');
        }}
        noOptionsText={noOptionsText}
        slotProps={{
          listbox: {
            // A page that fits without a scrollbar can never be scrolled to its end: ask for the next one straight away.
            ref: (list: HTMLElement | null) => {
              if (list && onLoadMore && list.scrollHeight - list.clientHeight < LOAD_MORE_EDGE) onLoadMore();
            },
            onScroll: (event: UIEvent<HTMLElement>) => {
              const list = event.currentTarget;
              if (onLoadMore && list.scrollHeight - list.scrollTop - list.clientHeight < LOAD_MORE_EDGE) onLoadMore();
            },
          },
        }}
        renderOption={(props, option) => (
          <li {...props} key={option.key}>
            <Typography sx={{ fontSize: 14, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {option.value}
            </Typography>
            {option.favorite && <StarIcon aria-label="Favorite" sx={{ fontSize: 16, color: palette.warning['50'], ml: 1, flexShrink: 0 }} />}
          </li>
        )}
        size="small"
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={placeholder}
            error={hasError}
            inputProps={{ ...params.inputProps, 'aria-label': ariaLabel }}
            InputProps={{
              ...params.InputProps,
              startAdornment: <SearchIcon sx={{ fontSize: 18, color: palette.neutral['40'], ml: 0.5 }} />,
              endAdornment: (
                <>
                  {loading ? <CircularProgress size={16} /> : null}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                backgroundColor: palette.solid.white,
                borderRadius: '8px',
                fontSize: 14,
                minHeight: 40,
              },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: hasError ? palette.negative.main : palette.neutral['10'] },
            }}
          />
        )}
      />
      {hasError && errorMessage && (
        <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.negative.main }}>{errorMessage}</Typography>
      )}
    </Box>
  );
}
