import { useState } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import { CustomAutoComplete, CustomLabel, CustomTextArea, MaterialSymbol, type AutoCompleteOption } from '../../../../components/common';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { useSettingsMasterCodesList } from '../../../../sdk/settings-master-codes';
import type { IcdRef } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { chipSx } from '../styles';
import { fieldErrorSx, helperSx } from './report-form-styles';

interface ReportIndicationProps {
  indication: string;
  /** The ICD codes picked at scheduling — the "From schedule:" line, never the report's own (nor the chief complaint, KAN-2089). */
  scheduleCodes: readonly IcdRef[];
  /** Attached ICD codes, labelled (uuid → "K63.5"). */
  codes: AutoCompleteOption[];
  readOnly: boolean;
  /** Inline required messages, '' when none. */
  indicationError: string;
  codesError: string;
  /** The Add indication search was left: from now on a missing ICD code shows `codesError`. */
  onCodesTouched: () => void;
  onChange: (indication: string) => void;
  onBlur: () => void;
  /** "Add indication": free text lands as a new line; an ICD pick only attaches its code (listed below the search). */
  onAppend: (line: string, code?: AutoCompleteOption) => void;
  onRemoveCode: (uuid: string) => void;
}

/**
 * Diagnostic Indication (reference): what the schedule said (reason + its ICD codes), the editable text,
 * and "Add indication" — type free text and press Enter for a new line, or search ICD-10 and pick to
 * attach the code under "Diagnosis Codes (ICD-10)".
 */
export default function ReportIndication({ indication, scheduleCodes, codes, readOnly, indicationError, codesError, onCodesTouched, onChange, onBlur, onAppend, onRemoveCode }: ReportIndicationProps) {
  const [search, setSearch] = useState('');
  // Bumped after each append so the typeahead remounts empty (it is not freeSolo and keeps its own text).
  const [round, setRound] = useState(0);
  const query = useDebouncedValue(search, 250);
  // Active ICD codes from the master — listed as soon as the box opens, narrowed as you type.
  const icd = useSettingsMasterCodesList({ code_type: 'ICD', status: 1, search: query || undefined, page_size: 20 });
  // A code already attached is not offered again (KAN-2019).
  const options: AutoCompleteOption[] = (icd.data?.data.results ?? []).filter((c) => !codes.some((p) => p.key === c.uuid)).map((c) => ({ key: c.uuid, value: `${c.code} - ${c.description}`, chip: c.code, favorite: c.is_favorite }));
  const append = (line: string, code?: AutoCompleteOption) => {
    if (!line.trim()) return;
    onAppend(line.trim(), code);
    setSearch('');
    setRound((r) => r + 1);
  };

  return (
    <Box>
      <CustomLabel label="Diagnostic Indication" isRequired />
      {scheduleCodes.length > 0 && (
        <Box sx={{ mb: 0.75, ...helperSx }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, fontStyle: 'italic' }}>
            <MaterialSymbol name="calendar_month" size={14} />
            <span><Box component="span" sx={{ fontWeight: 600, fontStyle: 'normal', color: palette.text.primary }}>From schedule:</Box></span>
          </Box>
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.5 }} aria-label="Scheduled ICD-10 codes">
            {scheduleCodes.map((c) => <Box key={c.uuid} component="span" title={`${c.code} - ${c.description}`} sx={chipSx(false)}>{c.code} - {c.description}</Box>)}
          </Box>
        </Box>
      )}
      <CustomTextArea disableResize name="indication" placeholder="Enter or edit clinical indication…" value={indication} minRow={3} isDisabled={readOnly} hasError={!!indicationError} errorMessage={indicationError} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
      {!readOnly && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
          <Typography sx={{ ...helperSx, whiteSpace: 'nowrap' }}>Add indication:</Typography>
          {/* Enter with a highlighted option is the pick (MUI prevents default); Enter on plain text appends it. */}
          <Box sx={{ flex: 1, minWidth: 0 }} onBlur={onCodesTouched} onKeyDown={(e) => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); append(search); } }}>
            <CustomAutoComplete
              key={round} options={options} value="" loading={icd.isFetching} ariaLabel="Add indication"
              placeholder="Select" noOptionsText={query ? 'No ICD-10 code matches — press Enter to add the text' : 'No ICD-10 codes in the master'}
              onInputChange={setSearch}
              onChange={(key) => { const picked = options.find((o) => o.key === key); if (picked) append(picked.value, picked); }}
            />
          </Box>
          <IconButton size="small" aria-label="Append indication" disabled={!search.trim()} onClick={() => append(search)}><MaterialSymbol name="add" size={18} /></IconButton>
        </Box>
      )}
      {/* Required to sign: the claim's diagnoses (the server lists "Diagnosis codes (ICD-10)" as outstanding without one). */}
      <Box sx={{ mt: 1.5 }}><CustomLabel label="Diagnosis Codes (ICD-10)" isRequired /></Box>
      {codes.length === 0 && <Typography sx={helperSx}>No ICD-10 code attached yet — pick one under Add indication.</Typography>}
      {codesError && <Typography role="alert" sx={fieldErrorSx}>{codesError}</Typography>}
      {codes.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }} aria-label="ICD-10 codes">
          {codes.map((c) => (
            <ButtonBase key={c.key} disabled={readOnly} aria-label={`Remove ${c.chip ?? c.value}`} title={c.value} onClick={() => onRemoveCode(c.key)} sx={{ ...chipSx(true), display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              {c.chip ?? c.value}{!readOnly && <MaterialSymbol name="close" size={14} />}
            </ButtonBase>
          ))}
        </Box>
      )}
    </Box>
  );
}
