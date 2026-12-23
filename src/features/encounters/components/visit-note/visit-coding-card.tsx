import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { Box, Typography } from '@mui/material';
// SVGs: the up / down arrows are not in the Material Symbols webfont subset.
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import {
  CardSkeleton, CustomAutoComplete, CustomButton, CustomCheckbox, CustomInput, CustomLabel, LookupDeniedHint, MaterialSymbol,
} from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { describeApiError } from '../../../../lib/api-error';
import type { VisitCoding, VisitCodingWrite } from '../../../../sdk/schemas';
import { settingsMasterCodesList } from '../../../../sdk/settings-master-codes';
import { palette } from '../../../../theme/palette';
import { MSG } from '../../constants/messages';
import { MAX_MODIFIERS } from '../../constants/report';
import { useLookupOptions } from '../../hooks/use-lookup-options';
import { useVisitCoding } from '../../hooks/use-visit-coding';
import { sectionCardSx, sectionTitleSx } from '../styles';
import {
  fromCoding, initialCoding, lineFromPick, MAX_DIAGNOSES, MAX_LINES, MAX_POINTERS, POINTER_LETTERS, toCodingPayload, VISIT_CODING_ID, visitCodingSchema,
  type VisitCodingValues,
} from './visit-coding-schema';
import { codingBadgeSx, codingRowSx } from './visit-note-styles';

const AUTOSAVE_MS = 600;
const muted = { fontSize: 13, color: palette.text.secondary } as const;

/**
 * The visit's billing codes (W2): diagnoses in claim order and the procedure / E&M lines with units,
 * modifiers and diagnosis pointers. Autosaves; read-only once the note is signed or the visit is billed.
 * Not shown for a note that does not bill (the server answers `no_appointment`).
 */
export default function VisitCodingCard({ appointmentUuid, noteImpressions, seed, showMissing = false, onError }: {
  appointmentUuid: string;
  /** Save & Sign was tried: an empty diagnoses or procedures list is marked red. */
  showMissing?: boolean;
  /** The ICD codes the note's Impressions hold on screen, saved or not; undefined = the server's list. */
  noteImpressions?: string[];
  /** A never-saved note's fallback diagnoses: the appointment's indications, used when the note names none (KAN-1911). */
  seed?: VisitCodingValues['diagnoses'];
  onError: (message: string) => void;
}) {
  const coding = useVisitCoding(appointmentUuid);
  if (coding.hidden) return null;
  return (
    <Box component="section" id={VISIT_CODING_ID} sx={sectionCardSx}>
      <Typography component="h3" sx={sectionTitleSx}>Coding</Typography>
      {coding.isLoading ? <Box sx={{ mt: 1.25 }}><CardSkeleton fields={4} /></Box>
        : !coding.coding ? <Typography sx={{ mt: 1.25, fontSize: 13, color: palette.negative.main }}>{describeApiError(coding.error, 'Could not load the visit codes.')}</Typography>
          : <CodingForm coding={coding.coding} noteImpressions={noteImpressions} seed={seed} showMissing={showMissing} save={coding.save} onError={onError} />}
    </Box>
  );
}

/** A required list's label, red while it is empty after Save & Sign was tried. */
const listLabel = (text: string, missing: boolean) => (missing ? <Box component="span" sx={{ color: palette.negative.main }}>{text}</Box> : text);

function CodingForm({ coding, noteImpressions, seed, showMissing, save, onError }: {
  coding: VisitCoding; noteImpressions?: string[]; seed?: VisitCodingValues['diagnoses']; showMissing: boolean;
  save: (data: VisitCodingWrite) => Promise<void>; onError: (message: string) => void;
}) {
  const readOnly = !coding.editable;
  // Seeded once from the read: a save's echo never overwrites what is being typed.
  // A visit never coded opens with the note's own codes, which differ from what is saved, so autosave files them;
  // with no impression to take, the schedule's indications open the diagnoses instead (KAN-1911).
  const [initial] = useState(() => {
    const opened = initialCoding(coding);
    if (opened.diagnoses.length || readOnly || !seed?.length || coding.diagnoses.length || coding.lines.length) return opened;
    const diagnoses = seed.slice(0, MAX_DIAGNOSES);
    return { diagnoses, lines: opened.lines.map((line) => ({ ...line, pointers: line.pointers.length ? line.pointers : [diagnoses[0].uuid] })) };
  });
  const { control, setValue } = useForm<VisitCodingValues>({ resolver: zodResolver(visitCodingSchema), defaultValues: initial, mode: 'onChange' });
  const values = useWatch({ control }) as VisitCodingValues;
  const pending = visitCodingSchema.safeParse(values).success ? JSON.stringify(toCodingPayload(values)) : null;
  const settled = useDebouncedValue(pending, AUTOSAVE_MS);
  const lastSaved = useRef(JSON.stringify(toCodingPayload(fromCoding(coding))));

  const write = (payload: string | null) => {
    if (readOnly || !payload || payload === lastSaved.current) return;
    const before = lastSaved.current;
    lastSaved.current = payload;
    save(JSON.parse(payload) as VisitCodingWrite).catch((e) => { lastSaved.current = before; onError(describeApiError(e, MSG.failedSave('visit codes'))); });
  };
  const latest = useRef({ write, pending });
  useEffect(() => { latest.current = { write, pending }; });
  useEffect(() => { latest.current.write(settled); }, [settled]);
  // Leaving inside the debounce window still files the last valid change.
  useEffect(() => () => latest.current.write(latest.current.pending), []);

  return (
    <Box sx={{ mt: 1.25 }}>
      <Diagnoses control={control} setValue={setValue} readOnly={readOnly} showMissing={showMissing} impressions={coding.impressions} noteImpressions={noteImpressions} onError={onError} />
      <Lines control={control} readOnly={readOnly} showMissing={showMissing} />
    </Box>
  );
}

/** A code search box that starts over after each pick (the `round` key remounts it); `take` returns the picked option. */
function useCodePicker(kind: 'icd' | 'cpt', readOnly: boolean) {
  const [search, setSearch] = useState('');
  const [round, setRound] = useState(0);
  const query = useDebouncedValue(search, 250);
  const lookup = useLookupOptions(readOnly ? undefined : kind, { search: query });
  const take = (uuid: string) => {
    setSearch('');
    setRound((r) => r + 1);
    return lookup.options.find((o) => o.key === uuid);
  };
  return { ...lookup, query, round, setSearch, take };
}

function Diagnoses({ control, setValue, readOnly, showMissing, impressions, noteImpressions, onError }: {
  control: Control<VisitCodingValues>; setValue: UseFormSetValue<VisitCodingValues>; readOnly: boolean; showMissing: boolean; impressions: VisitCoding['impressions'];
  noteImpressions?: string[]; onError: (message: string) => void;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'diagnoses', keyName: 'key' });
  const lines = useWatch({ control, name: 'lines' });
  const icd = useCodePicker('icd', readOnly);
  const [copying, setCopying] = useState(false);
  const has = (uuid: string) => fields.some((f) => f.uuid === uuid);
  const room = MAX_DIAGNOSES - fields.length;
  const missing = showMissing && fields.length === 0;

  /** KAN-2050: copies what the note's Impressions say now — saved or not. A code the server has not resolved
   *  (picked since the last save) is looked up in the master by its exact code. */
  const copyImpressions = async () => {
    const known = new Map(impressions.map((i) => [i.code, i]));
    const wanted = noteImpressions ?? impressions.map((i) => i.code);
    setCopying(true);
    try {
      const looked = await Promise.all(wanted.filter((code) => !known.has(code)).map((code) => (
        settingsMasterCodesList({ code_type: 'ICD', status: 1, search: code, page_size: 20 })
          .then((r) => r.data.results.find((row) => row.code === code))
      )));
      looked.forEach((row) => row && known.set(row.code, row));
      const add = wanted.flatMap((code) => known.get(code) ?? []).filter((row) => !has(row.uuid)).slice(0, room);
      if (add.length) append(add.map(({ uuid, code, description }) => ({ uuid, code, description })));
      else onError(wanted.length ? 'Every impression is already in the diagnoses.' : 'The note has no impressions to copy.');
    } catch (e) {
      onError(describeApiError(e, 'Could not copy the impressions.'));
    } finally {
      setCopying(false);
    }
  };

  const pick = (uuid: string) => {
    const option = icd.take(uuid);
    if (option && !has(uuid)) append({ uuid, code: option.chip ?? option.value, description: option.value.split(' - ').slice(1).join(' - ') });
  };
  /** A removed diagnosis leaves every line's pointers too. */
  const drop = (index: number) => {
    const uuid = fields[index].uuid;
    remove(index);
    lines.forEach((line, i) => { if (line.pointers.includes(uuid)) setValue(`lines.${i}.pointers`, line.pointers.filter((p) => p !== uuid), { shouldValidate: true }); });
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        <CustomLabel label={listLabel(`Diagnoses (ICD-10) ${fields.length}/${MAX_DIAGNOSES}`, missing)} isRequired />
        {!readOnly && (
          <CustomButton variant="outline" size="sm" disabled={room <= 0} loading={copying} onClick={() => void copyImpressions()}>
            Copy from Impressions
          </CustomButton>
        )}
      </Box>
      {fields.map((field, index) => (
        <Box key={field.key} sx={{ ...codingRowSx, display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box component="span" sx={codingBadgeSx}>{POINTER_LETTERS[index]}</Box>
          <Typography sx={{ fontSize: 13.5, flex: 1, minWidth: 0 }}>
            <Box component="span" sx={{ fontWeight: 600 }}>{field.code}</Box><Box component="span" sx={muted}> — {field.description}</Box>
          </Typography>
          {!readOnly && (
            <Box sx={{ display: 'flex', gap: 0.25 }}>
              <CustomButton variant="text" size="sm" disabled={index === 0} tooltip="Move up" aria-label={`Move ${field.code} up`} icon={<ArrowUpwardIcon sx={{ fontSize: 16 }} />} onClick={() => move(index, index - 1)} />
              <CustomButton variant="text" size="sm" disabled={index === fields.length - 1} tooltip="Move down" aria-label={`Move ${field.code} down`} icon={<ArrowDownwardIcon sx={{ fontSize: 16 }} />} onClick={() => move(index, index + 1)} />
              <CustomButton variant="text" size="sm" tooltip="Remove" aria-label={`Remove ${field.code}`} icon={<MaterialSymbol name="delete" size={16} color={palette.negative.main} />} onClick={() => drop(index)} />
            </Box>
          )}
        </Box>
      ))}
      {!readOnly && (room > 0 ? (
        <>
          <CustomAutoComplete
            key={icd.round} hasError={missing} options={icd.options.filter((o) => !has(o.key))} value="" loading={icd.loading} onChange={(uuid) => uuid && pick(uuid)} onInputChange={icd.setSearch}
            placeholder="Select" ariaLabel="Add diagnosis" noOptionsText={icd.query ? 'No ICD-10 codes match' : 'No ICD-10 codes in the master'}
          />
          {icd.denied && <LookupDeniedHint thing="the ICD-10 codes" />}
        </>
      ) : <Typography sx={muted}>A visit carries at most {MAX_DIAGNOSES} diagnoses.</Typography>)}
    </Box>
  );
}

function Lines({ control, readOnly, showMissing }: { control: Control<VisitCodingValues>; readOnly: boolean; showMissing: boolean }) {
  const { fields, append, remove } = useFieldArray({ control, name: 'lines', keyName: 'key' });
  const missing = showMissing && fields.length === 0;
  const diagnoses = useWatch({ control, name: 'diagnoses' });
  const cpt = useCodePicker('cpt', readOnly);

  const has = (uuid: string) => fields.some((f) => f.procedure === uuid);

  const pick = (uuid: string) => {
    const option = cpt.take(uuid);
    if (option && !has(uuid)) append(lineFromPick(option, diagnoses[0]?.uuid));
  };

  return (
    <Box>
      <CustomLabel label={listLabel('Procedures CPT', missing)} isRequired />
      {fields.map((field, index) => (
        <Box key={field.key} sx={codingRowSx}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1 }}>
            <Box component="span" sx={codingBadgeSx}>{index + 1}</Box>
            <Typography sx={{ fontSize: 13.5, flex: 1, minWidth: 0 }}>
              <Box component="span" sx={{ fontWeight: 600 }}>{field.code}</Box><Box component="span" sx={muted}> — {field.description}</Box>
            </Typography>
            {!readOnly && <CustomButton variant="text" size="sm" tooltip="Remove" aria-label={`Remove line ${index + 1}`} icon={<MaterialSymbol name="delete" size={16} color={palette.negative.main} />} onClick={() => remove(index)} />}
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 2 }}>
            <Box sx={{ width: 80 }}>
              <CustomLabel label="Units" isRequired />
              <RHFInput<VisitCodingValues> name={`lines.${index}.units`} control={control} placeholder="1" isDecimal maxDecimals={2} disableField={readOnly} ariaLabel={`Line ${index + 1} units`} bgWhite />
            </Box>
            <Box>
              <CustomLabel label="Modifiers" />
              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${MAX_MODIFIERS}, 56px)`, gap: 0.75 }}>
                {Array.from({ length: MAX_MODIFIERS }, (_, m) => (
                  <Controller
                    key={m} name={`lines.${index}.modifiers.${m}`} control={control}
                    render={({ field: box, fieldState }) => (
                      <CustomInput
                        name={box.name} value={box.value ?? ''} placeholder="—" maxLength={2} disableField={readOnly} bgWhite ariaLabel={`Line ${index + 1} modifier ${m + 1}`}
                        hasError={!!fieldState.error} errorMessage={fieldState.error?.message}
                        onChange={(e) => box.onChange(e.target.value.toUpperCase())} onBlur={box.onBlur}
                      />
                    )}
                  />
                ))}
              </Box>
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <CustomLabel label={`Diagnosis Pointers (up to ${MAX_POINTERS})`} />
              <Controller
                name={`lines.${index}.pointers`} control={control}
                render={({ field: pointers, fieldState }) => {
                  const picked = pointers.value ?? [];
                  return (
                    <Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                        {diagnoses.map((d, n) => {
                          const checked = picked.includes(d.uuid);
                          return (
                            <Box key={d.uuid} title={`${d.code} — ${d.description}`}>
                              <CustomCheckbox
                                label={POINTER_LETTERS[n]} checked={checked} disabled={readOnly || (!checked && picked.length >= MAX_POINTERS)}
                                onChange={() => pointers.onChange(checked ? picked.filter((u) => u !== d.uuid) : [...picked, d.uuid])}
                              />
                            </Box>
                          );
                        })}
                        {diagnoses.length === 0 && <Typography sx={muted}>Add a diagnosis first.</Typography>}
                      </Box>
                      {fieldState.error && <Typography sx={{ fontSize: 12, color: palette.negative.main, mt: 0.5 }}>{fieldState.error.message}</Typography>}
                    </Box>
                  );
                }}
              />
            </Box>
          </Box>
        </Box>
      ))}
      {!readOnly && fields.length < MAX_LINES && (
        <>
          <CustomAutoComplete
            key={cpt.round} hasError={missing} options={cpt.options.filter((o) => !has(o.key))} value="" loading={cpt.loading} onChange={(uuid) => uuid && pick(uuid)} onInputChange={cpt.setSearch}
            placeholder="Select" ariaLabel="Add procedure" noOptionsText={cpt.query ? 'No procedure codes match' : 'No procedure codes in the master'}
          />
          {cpt.denied && <LookupDeniedHint thing="the procedure codes" />}
        </>
      )}
    </Box>
  );
}
