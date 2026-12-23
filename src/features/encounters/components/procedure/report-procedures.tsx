import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomInput } from '../../../../components/common';
import { Clip, CustomLabel, CustomMultiAutoComplete, type AutoCompleteOption } from '../../../../components/common';
import type { IdOption, ProcedureCode } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import {
  MAX_MODIFIERS, MAX_UNITS, modifiersOf, performedFromMaster, procedureRowProblem, typedProcedure, type PerformedProcedure,
} from '../../constants/report';
import { fieldErrorSx, helperSx } from './report-form-styles';

interface ReportProceduresProps {
  performed: PerformedProcedure[];
  /** Every active code of the practice's CPT master (`options.procedure_codes`), the same on every tab. */
  codes: ProcedureCode[];
  /** The modifiers offered per procedure (`options.modifiers`). */
  modifiers: IdOption[];
  readOnly: boolean;
  /** The inline required message, '' when none. */
  error: string;
  /** The search box was left: from now on a missing pick shows `error`. */
  onTouched: () => void;
  onChange: (next: PerformedProcedure[]) => void;
}

const label = (p: PerformedProcedure) => `${p.code} — ${p.label ?? p.code}`;
// Wide enough for the four modifiers a claim line allows on one line, so no row grows taller than the rest.
const rowSx = {
  display: 'grid', gridTemplateColumns: { xs: '1fr', md: '5.5rem minmax(0, 1fr) 4rem 26rem' }, alignItems: 'center', columnGap: 1.5, rowGap: 0.75,
} as const;
const matches = (q: string, ...texts: string[]) => !q || texts.some((t) => t.toLowerCase().includes(q));

/** One procedure's modifiers: searched from the served list, up to four, in the order picked (claim order). */
function ModifierPicker({ value, modifiers, onChange }: { value: string[]; modifiers: IdOption[]; onChange: (next: string[]) => void }) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const labelOf = (id: string) => modifiers.find((m) => m.id === id)?.label;
  const options: AutoCompleteOption[] = modifiers.filter((m) => matches(q, m.id, m.label)).map((m) => ({ key: m.id, value: `${m.id} — ${m.label}`, chip: m.id }));
  const picked: AutoCompleteOption[] = value.map((m) => ({ key: m, value: labelOf(m) ? `${m} — ${labelOf(m)}` : m, chip: m }));
  return (
    <CustomMultiAutoComplete
      ariaLabel="Modifiers" placeholder={value.length ? '' : 'Select'} options={options} value={picked} onInputChange={setSearch}
      onChange={(next) => { if (next.length <= MAX_MODIFIERS) onChange(next.map((o) => o.key)); }}
    />
  );
}

/**
 * Procedures performed, picked from the practice's CPT master — every active code, on every report tab.
 * Each pick opens with one unit and its master row's
 * modifiers; the endoscopist changes Units and modifiers per procedure (the claim line's).
 */
export default function ReportProcedures({ performed, codes, modifiers, readOnly, error, onTouched, onChange }: ReportProceduresProps) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const found: AutoCompleteOption[] = codes.filter((c) => matches(q, c.code, c.description)).map((c) => ({ key: c.code, value: `${c.code} — ${c.description}`, chip: c.code, favorite: c.is_favorite }));
  // Nothing in the master matches: the typed text is offered as "Add …" instead of "No matches".
  const typed = found.length ? null : typedProcedure(search);
  const addable = typed && !performed.some((p) => p.code === typed.code) ? typed : null;
  const options = addable ? [{ key: addable.code, value: `Add "${label(addable)}"`, chip: addable.code }] : found;
  const picked: AutoCompleteOption[] = performed.map((p) => ({ key: p.code, value: label(p), chip: p.code }));
  const update = (code: string, patch: Partial<PerformedProcedure>) => onChange(performed.map((p) => (p.code === code ? { ...p, ...patch } : p)));
  const setModifiers = (code: string, next: string[]) => update(code, { modifiers: next, modifier: next.join(',') });

  return (
    <Box>
      <CustomLabel label="Procedures performed" isRequired />
      <Box onBlur={onTouched}>
      <CustomMultiAutoComplete
        ariaLabel="Procedures performed" placeholder="Select" options={options} value={picked}
        disabled={readOnly} hasError={!!error} onInputChange={setSearch}
        // Enter picks the first match, or the "Add …" row when nothing in the master matches (KAN-2017).
        autoHighlight
        onChange={(next) => onChange(next.map((o) => {
          return performed.find((p) => p.code === o.key) ?? (o.key === addable?.code ? addable : performedFromMaster(o.key, codes.find((c) => c.code === o.key)));
        }))}
      />
      </Box>
      {error && <Typography role="alert" sx={fieldErrorSx}>{error}</Typography>}
      {performed.length === 0 ? (
        <Typography sx={{ ...helperSx, mt: 0.75 }}>
          {codes.length ? "No procedure picked yet — search the practice's procedure master, or type a code and description to add one." : "The practice's procedure master has no active code for this report."}
        </Typography>
      ) : (
        <Box component="ul" sx={{ m: 0, mt: 1.25, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1 }}>
          {/* One grid for the header and every row, so Code / Description / Units / Modifiers line up (KAN-2065). */}
          <Box component="li" aria-hidden sx={{ ...rowSx, display: { xs: 'none', md: 'grid' }, ...helperSx, fontWeight: 600 }}>
            <span>Code</span><span>Description</span><span>Units</span><span>Modifiers</span>
          </Box>
          {performed.map((p) => {
            const mods = modifiersOf(p);
            return (
              <Box component="li" key={p.code} sx={{ ...rowSx, fontSize: 13, color: palette.text.primary }}>
                <Box component="span" sx={{ fontWeight: 600 }}>{p.code}</Box>
                <Clip text={`${p.label ?? p.code}${p.typed ? ' (not in the master)' : ''}`} maxWidth={9999} />
                {/* Keyed on the saved value, so the server's echo re-seeds the box. */}
                <UnitsInput key={p.units ?? 1} row={p} readOnly={readOnly} onCommit={(units) => update(p.code, { units })} />
                {readOnly ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                    {!mods.length && <Box component="span" sx={helperSx}>No modifier</Box>}
                    {mods.map((m) => (
                      <Box key={m} component="span" sx={{ px: 0.75, py: 0.25, borderRadius: '6px', fontSize: 12, fontWeight: 600, backgroundColor: palette.neutral['05'], border: `1px solid ${palette.neutral['10']}` }}>{m}</Box>
                    ))}
                  </Box>
                ) : (
                  <ModifierPicker value={mods} modifiers={modifiers} onChange={(next) => setModifiers(p.code, next)} />
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

/** One row's Units (1–99): typed freely, saved when the box is left and valid. Keyed by the parent on the saved value. */
function UnitsInput({ row, readOnly, onCommit }: { row: PerformedProcedure; readOnly: boolean; onCommit: (units: number) => void }) {
  const [units, setUnits] = useState(String(row.units ?? 1));
  const problem = procedureRowProblem(units, []);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
      {/* The header names the column on a wide screen; stacked on a phone, the row says it. */}
      <Box component="span" sx={{ ...helperSx, display: { md: 'none' } }}>Units</Box>
      <Box sx={{ width: 56 }}>
        <CustomInput
          name={`units-${row.code}`} ariaLabel={`${row.code} units`} placeholder="1" value={units} isNumeric maxLength={2} maxValue={MAX_UNITS}
          disableField={readOnly} bgWhite onChange={(e) => setUnits(e.target.value)}
          onBlur={() => { if (!problem && Number(units) !== (row.units ?? 1)) onCommit(Number(units)); }}
        />
      </Box>
      {problem && <Typography sx={{ width: '100%', fontSize: 12, color: palette.negative.main }}>{problem}</Typography>}
    </Box>
  );
}
