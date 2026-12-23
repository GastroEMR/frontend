import { useState } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import {
  CustomAutoComplete, CustomMultiSelect, CustomSelect, CustomTextArea, LookupDeniedHint, MaterialSymbol,
} from '../../../../components/common';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { palette } from '../../../../theme/palette';
import type { LookupKind, VisitNoteField } from '../../constants/visit-note-templates';
import { joinLookupValue, splitLookupValue } from '../../data/note-values';
import { useLookupOptions } from '../../hooks/use-lookup-options';
import { chipSx } from '../styles';
import { VitalsAnswer } from './visit-note-document';

const THING: Record<LookupKind, string> = {
  people: 'the staff directory',
  providers: 'the provider list',
  clinicians: 'the clinicians master',
  icd: 'the codes master',
  cpt: 'the codes master',
  vitals: "this patient's vitals",
};

// KAN-2094: the two header people rows each list their own half of the directory —
// Nurse(s) the clinical (provider) accounts, Staff the non-provider (user) accounts.
const USER_TYPE: Record<string, 'provider' | 'user'> = { nurses: 'provider', staff: 'user' };

// A stored code line is `CODE - Description`; anything else under a codes row is text somebody typed.
const isCodeLine = (line: string) => /^\S+ - /.test(line);

/** Lines the lookup holds that are not one of its options — an older note's typed answer, kept and removable. */
export function ExtraLines({ lines, onRemove }: { lines: string[]; onRemove: (line: string) => void }) {
  if (lines.length === 0) return null;
  return (
    <Box component="ul" sx={{ m: 0, mt: 0.75, p: 0, listStyle: 'none' }}>
      {lines.map((line) => (
        <Box component="li" key={line} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography sx={{ fontSize: 13, color: palette.text.secondary, flex: 1, minWidth: 0 }}>{line}</Typography>
          <IconButton size="small" aria-label={`Remove ${line}`} onClick={() => onRemove(line)}>
            <MaterialSymbol name="close" size={14} />
          </IconButton>
        </Box>
      ))}
    </Box>
  );
}

/**
 * A row whose answer is picked from a master or the chart: people from the
 * directory, clinicians from their master, codes from the codes master (a
 * server-searched typeahead with chips), one vitals row of this patient.
 *
 * The note stores the picked labels one per line, so every reader prints
 * them as text; a stored line that matches no option (an older note's typed
 * answer) stays visible under the control and can be removed.
 */
export default function LookupField({ field, kind, value, patientUuid, readOnly, onChange }: {
  field: VisitNoteField;
  kind: LookupKind;
  value: string;
  patientUuid: string;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState('');
  // Bumped after each pick so the typeahead remounts empty (it is not freeSolo and keeps its own text).
  const [round, setRound] = useState(0);
  const query = useDebouncedValue(search, 250);
  const isCodes = kind === 'icd' || kind === 'cpt';
  const userType = kind === 'people' ? USER_TYPE[field.source ?? ''] : undefined;
  const { options, loading, denied } = useLookupOptions(readOnly ? undefined : kind, { patientUuid, search: isCodes ? query : '', userType });

  if (readOnly && kind === 'vitals') return value.trim() ? <VitalsAnswer value={value} /> : <Typography sx={{ fontSize: 14 }}>—</Typography>;
  if (readOnly) {
    return <Typography sx={{ fontSize: 14, color: palette.text.primary, whiteSpace: 'pre-line' }}>{value.trim() || '—'}</Typography>;
  }

  const labels = new Set(options.map((option) => option.value));
  // A code stays a chip after the search that found it moves on; the other kinds hold their whole list.
  const { selected, extra } = splitLookupValue(value, isCodes ? isCodeLine : (line) => labels.has(line));
  const removeExtra = (line: string) => onChange(joinLookupValue(selected, extra.filter((item) => item !== line)));

  if (denied) {
    return (
      <Box>
        <LookupDeniedHint thing={THING[kind]} />
        <CustomTextArea name={field.key} placeholder="" value={value} minRow={2} onChange={(e) => onChange(e.target.value)} />
      </Box>
    );
  }

  if (isCodes) {
    const add = (label: string) => {
      if (!selected.includes(label)) onChange(joinLookupValue([...selected, label], extra));
      setSearch('');
      setRound((r) => r + 1);
    };
    return (
      <Box>
        <CustomAutoComplete
          key={round}
          options={options}
          value=""
          loading={loading}
          ariaLabel={field.label}
          placeholder="Select"
          noOptionsText={query ? 'No code matches' : 'No codes in the master'}
          onInputChange={setSearch}
          onChange={(key) => { const picked = options.find((option) => option.key === key); if (picked) add(picked.value); }}
        />
        {selected.length > 0 && (
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1 }} aria-label={`${field.label} codes`}>
            {selected.map((line) => (
              <ButtonBase
                key={line}
                aria-label={`Remove ${line}`}
                title={line}
                onClick={() => onChange(joinLookupValue(selected.filter((item) => item !== line), extra))}
                sx={{ ...chipSx(true), display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
              >
                {line.split(' - ')[0]}<MaterialSymbol name="close" size={14} />
              </ButtonBase>
            ))}
          </Box>
        )}
        <ExtraLines lines={extra} onRemove={removeExtra} />
      </Box>
    );
  }

  if (kind === 'vitals') {
    return (
      <Box>
        <CustomSelect
          name={field.key}
          ariaLabel={field.label}
          placeholder="Select"
          value={selected[0] ?? ''}
          items={options.map((option) => ({ value: option.value, label: option.value }))}
          onChange={(e) => onChange(joinLookupValue(e.target.value ? [e.target.value] : [], extra))}
        />
        {/* The picked entry, readable as a table under the one-line pick. */}
        {selected[0] && <VitalsAnswer value={selected[0]} />}
        <ExtraLines lines={extra} onRemove={removeExtra} />
      </Box>
    );
  }

  return (
    <Box>
      <CustomMultiSelect
        placeholder="Select"
        options={options.map((option) => ({ key: option.key, value: option.value }))}
        value={options.filter((option) => selected.includes(option.value)).map((option) => option.key)}
        onChange={(keys) => onChange(joinLookupValue(options.filter((option) => keys.includes(option.key)).map((option) => option.value), extra))}
        enableSearch
        bgWhite
      />
      <ExtraLines lines={extra} onRemove={removeExtra} />
    </Box>
  );
}
