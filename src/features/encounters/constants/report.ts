import type {
  DetailSelect, FindingField, FindingFieldKindEnum, HemostasisInput, HemostasisMethod, IdOption, ProcedureReport, RecallUnitEnum, ReportOptions, SesCdRow,
} from '../../../sdk/schemas';
import { modifierValid } from '../../../lib/billing-formats';
import { msg } from '../../../lib/field-schemas';

/** The served catalogs' types (`procedure/schema.py`), under the names the report uses. */
export type { DetailSelect, FindingField, HemostasisInput, HemostasisMethod, IdOption, ReportOptions, SesCdRow };
export type FindingFieldKind = FindingFieldKindEnum;

/** `show_when`: the select shows only while detail `key` holds one of `in` (AI Brand after an AI "Yes"). */

export const detailShown = (d: DetailSelect, details: Record<string, string>) => !d.show_when || d.show_when.in.includes(details[d.show_when.key] ?? '');

/**
 * A procedure row: picked from the CPT master, which brings its modifiers ("26,LT"); `units` (1–99) and
 * `modifiers` (≤ 4, per case) are the claim line's. `modifier` is the printed comma string the server derives.
 */
export interface PerformedProcedure { code: string; label?: string; modifier?: string; typed?: boolean; units?: number; modifiers?: string[] }

/** Server limits (`report.py` `MAX_UNITS`, `billing.models.MAX_MODIFIERS`). */
export const MAX_UNITS = 99;
export const MAX_MODIFIERS = 4;

/** Always four modifier boxes, the row's own first. */
export const fourBoxes = (modifiers: string[]) => [...modifiers, '', '', '', ''].slice(0, MAX_MODIFIERS);

/** A new row from a master pick: one unit, the master's modifiers. */
export const performedFromMaster = (code: string, master?: { description: string; modifier?: string }): PerformedProcedure => {
  // A master row saved as "11,11,12" offers each modifier once (KAN-2065).
  const modifiers = [...new Set((master?.modifier ?? '').split(',').map((m) => m.trim()).filter(Boolean))];
  return { code, label: master?.description ?? code, modifier: modifiers.join(','), units: 1, modifiers };
};

/** A CPT (`45380`, Category II/III `0999T`) or HCPCS Level II (`G0105`) code's shape. */
const CODE_SHAPE = /^(\d{5}|\d{4}[FTU]|[A-V]\d{4})$/;

/**
 * A procedure the master lacks (KAN-2017): "99999 Manual procedure" → code 99999, the rest its description.
 * Kept as typed by the server. Only when it opens with a code — a search word ("biopsy") is not one (KAN-1900).
 */
export const typedProcedure = (text: string): PerformedProcedure | null => {
  const [word = '', ...rest] = text.trim().split(/\s+/);
  const code = word.toUpperCase();
  return CODE_SHAPE.test(code) ? { code, label: rest.join(' ') || code, modifier: '', modifiers: [], units: 1, typed: true } : null;
};

/** The row's modifiers — an older row has only the comma string. */
export const modifiersOf = (p: PerformedProcedure): string[] => [...new Set(p.modifiers ?? (p.modifier ?? '').split(',').filter(Boolean))];

/** Why a row's typed units / modifier boxes cannot be saved, else '' (the server's `procedure_row_problem`). */
export const procedureRowProblem = (units: string, modifiers: string[]): string => {
  const n = Number(units);
  if (!/^\d+$/.test(units) || n < 1 || n > MAX_UNITS) return msg.between('Units', 1, MAX_UNITS);
  return modifiers.every((m) => m === '' || modifierValid(m)) ? '' : msg.invalid('Modifier');
};

/** Estimated blood loss ceiling, mL (the server's `report.MAX_BLOOD_LOSS_ML`). */
export const MAX_BLOOD_LOSS_ML = 5000;

/** The two bowel-prep assessment types (server `PREP_QUALITY_ASSESSMENT` / `PREP_BBPS`). */
export const QUALITY_TYPE = 'Quality Assessment';
export const BBPS_TYPE = 'Boston Bowel Prep Scale (BBPS)';

/** The report with its JSON columns typed (the SDK has them as untyped JSON). */
export type ReportRow = Omit<ProcedureReport, 'procedures_performed' | 'modifiers' | 'details' | 'bbps' | 'recommendations' | 'custom_recommendations' | 'outstanding'> & {
  procedures_performed: PerformedProcedure[];
  modifiers: string[];
  details: Record<string, string>;
  bbps: Record<string, number>;
  recommendations: string[];
  custom_recommendations: string[];
  outstanding: string[];
};

/** The Boston Bowel Prep Scale total: the scored regions summed, out of 9. */
export const bbpsTotal = (bbps: Record<string, number>) => Object.values(bbps).reduce((sum, n) => sum + n, 0);

/** "3 years" / "1 month" — '' while "Repeat procedure in" is unticked (the server's `recall_text`). */
export const recallText = (n: number | null | undefined, unit: RecallUnitEnum | undefined): string =>
  n ? `${n} ${n === 1 ? (unit ?? 'years').slice(0, -1) : unit ?? 'years'}` : '';

export type FindingValues = Record<string, unknown>;

const answered = (v: unknown) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
/** A retired field (no longer offered) shows only on a finding that already holds an answer for it, so it can be cleared. */
export const findingFieldShown = (f: FindingField, values: FindingValues) =>
  (!f.retired || answered(values[f.id])) && (!f.show_if || (f.show_is === undefined ? answered(values[f.show_if])
    : Array.isArray(values[f.show_if]) ? (values[f.show_if] as unknown[]).includes(f.show_is) : values[f.show_if] === f.show_is));

/**
 * The choices a select / checks field offers: its options, plus a saved answer it no longer offers (a retired option, or
 * a polyp count typed before it was a dropdown) — so an old finding shows what it holds and can untick it.
 */
export const findingFieldChoices = (f: FindingField, value: unknown): string[] => {
  const opts = f.options ?? [];
  const held = [value].flat().filter((v) => v != null && v !== '').map(String);
  return [...opts, ...held.filter((v) => !opts.includes(v))];
};

const joinAnd = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/** "Polypectomy performed using A and B. Specimen retrieved. Piecemeal resection. Complete removal." */
export const polypectomyNote = (v: FindingValues): string => {
  const methods = Array.isArray(v.removalMethods) ? (v.removalMethods as string[]) : [];
  if (!methods.length) return '';
  const retrieved = { Yes: 'Specimen retrieved.', No: 'Specimen not retrieved.' }[String(v.tissueRetrieved)] ?? '';
  return [`Polypectomy performed using ${joinAnd(methods)}.`, retrieved, v.resection ? `${String(v.resection)} resection.` : '', v.removal ? `${String(v.removal)} removal.` : '']
    .filter(Boolean).join(' ');
};

/** The notes a field's `compose` names. */
export const COMPOSERS: Record<string, (values: FindingValues) => string> = { polypectomy: polypectomyNote };
/** A `note` field's composed text (its `compose` names a `COMPOSERS` entry), or '' for any other field. */
export const composeNote = (f: FindingField, values: FindingValues) => (f.compose ? COMPOSERS[f.compose]?.(values) ?? '' : '');

/** A dose's total volume, '' until both the count and the per-injection volume are in. */
export const doseTotal = (d: { count?: string; volume?: string } | undefined): string => {
  const total = Number(d?.count) * Number(d?.volume);
  return d?.count && d?.volume && Number.isFinite(total) ? String(total) : '';
};

/** Saved as `{ [method label]: { [input id]: string, outcome?: string } }` — a key per ticked method. */
export type HemostasisValue = Record<string, Record<string, string>>;

/** "Hemostatic clip (No. of clips: 2, Outcome: Successful); Observation — self-limited" — in checklist order. */
export const hemostasisText = (value: unknown, methods: HemostasisMethod[]): string => {
  const v = (value ?? {}) as HemostasisValue;
  return methods.filter((m) => v[m.label]).map((m) => {
    const e = v[m.label];
    const parts = m.inputs.map((i): [string, string] => [i.label, i.kind === 'total' ? doseTotal(e) : e[i.id] ?? '']);
    if (m.outcome) parts.push(['Outcome', e.outcome ?? '']);
    const shown = parts.filter(([, t]) => t).map(([l, t]) => `${l}: ${t}`);
    return shown.length ? `${m.label} (${shown.join(', ')})` : m.label;
  }).join('; ');
};

/** Crohn's SES-CD for one segment: four served rows scored 0–3 (the button's index), summed out of 12. */
export type SesCdValue = Record<string, number>;
export const sesCdScore = (v: SesCdValue, rows: SesCdRow[]) => rows.reduce((sum, r) => sum + (v[r.id] ?? 0), 0);
/** Standard SES-CD bands: 0–2 remission, 3–6 mild, 7–15 moderate (a single segment tops out at 12). */
export const sesCdGrade = (score: number) => (score <= 2 ? 'Remission' : score <= 6 ? 'Mild' : 'Moderate');
/** "5 / 12 (Mild) — Ulcer size: Large (0.5–2 cm), Narrowings (strictures): None" — '' while nothing is scored. */
export const sesCdText = (value: unknown, rows: SesCdRow[]): string => {
  const v = (value ?? {}) as SesCdValue;
  const scored = rows.filter((r) => v[r.id] !== undefined);
  if (!scored.length) return '';
  const score = sesCdScore(v, rows);
  return `${score} / 12 (${sesCdGrade(score)}) — ${scored.map((r) => `${r.label}: ${r.options[v[r.id]]}`).join(', ')}`;
};

/** The served fields of a finding type, or none for an unknown type. */
export const findingFieldsOf = (options: Pick<ReportOptions, 'finding_fields'>, type: string): FindingField[] => options.finding_fields[type] ?? [];

/** The colon diagram (`/colon-diagram.png`, 1024×688): one clickable polygon per segment, in that image's pixels. */
export const COLON_DIAGRAM = { src: `${import.meta.env.BASE_URL}colon-diagram.png`, width: 1024, height: 688 } as const;
export const COLON_REGIONS: Record<string, string> = {
  terminal_ileum: '335,335 415,345 425,395 400,430 350,425 335,385',
  cecum: '220,360 240,325 300,320 335,360 335,440 300,470 240,460 220,420',
  appendix: '285,430 340,440 335,500 305,525 278,505 275,460',
  ascending: '225,125 330,120 335,300 330,365 225,365 220,200',
  hepatic_flexure: '262,95 388,90 385,160 330,180 290,165 260,140',
  transverse: '352,75 708,70 705,150 600,168 450,168 355,148 350,110',
  splenic_flexure: '652,62 758,68 758,150 700,175 660,150 650,100',
  descending: '678,155 803,150 805,360 800,425 700,420 680,260',
  sigmoid: '472,388 688,385 685,470 600,520 510,535 470,470',
  rectum: '417,488 523,485 525,580 500,650 450,640 415,560',
  anus: '457,627 508,625 510,665 485,677 458,660',
};

/** The EGD diagram (`/egd-diagram.png`, 652×611): one clickable polygon per segment, in that image's pixels. */
export const EGD_DIAGRAM = { src: `${import.meta.env.BASE_URL}egd-diagram.png`, width: 652, height: 611 } as const;
export const EGD_REGIONS: Record<string, string> = {
  esophagus_upper: '266,180 312,180 312,238 266,238',
  esophagus_mid: '266,238 312,238 313,294 265,294',
  esophagus_lower: '265,294 313,294 318,350 270,352',
  gej: '270,352 318,350 334,382 288,388',
  fundus: '334,382 360,356 402,352 422,378 416,410 376,406 340,396',
  gastric_body: '340,396 416,410 420,442 408,480 360,494 314,486 305,442',
  antrum: '314,486 360,494 372,520 346,544 302,546 285,518',
  pylorus: '246,496 288,500 292,534 258,540 242,518',
  duodenal_bulb: '205,470 252,468 254,508 208,512',
  duodenum_d2: '208,512 254,508 250,576 202,580',
  duodenum_d3: '232,572 300,564 346,576 340,600 250,602',
  duodenum_d4: '330,544 378,548 380,602 334,602',
};

/** The sigmoidoscopy diagram (design SVG, 700×1400): one path per segment the server serves for that kind. */
export const SIGMOID_DIAGRAM = { width: 700, height: 1400 } as const;
export const SIGMOID_REGIONS: Record<string, string> = {
  splenic_flexure: 'M100,100 C160,96 240,94 320,92 C380,90 420,94 440,104 C460,114 468,132 468,156 L388,156 C388,138 382,126 368,118 C354,110 320,108 280,110 C220,112 160,116 100,120 Z',
  descending_proximal: 'M388,156 C390,200 392,250 392,310 C392,350 391,380 390,410 L468,410 C469,380 470,350 470,310 C470,250 468,200 468,156 Z',
  descending_mid: 'M390,410 C388,460 386,510 386,560 C386,600 387,630 388,660 L466,660 C465,630 464,600 464,560 C464,510 466,460 468,410 Z',
  descending_distal: 'M388,660 C390,710 392,760 394,800 C396,830 398,850 400,870 L478,870 C476,850 474,830 472,800 C470,760 468,710 466,660 Z',
  sigmoid: 'M400,870 C396,900 380,930 356,956 C332,982 300,1002 268,1018 C236,1034 208,1048 188,1068 C168,1088 160,1112 164,1138 L242,1138 C238,1118 244,1100 260,1084 C276,1068 300,1054 332,1038 C364,1022 396,1002 420,976 C444,950 460,920 478,870 Z',
  rectum: 'M164,1138 C158,1172 152,1212 152,1252 C152,1290 160,1320 172,1340 C182,1356 194,1362 206,1362 C218,1362 230,1356 240,1340 C252,1320 260,1290 260,1252 C260,1212 254,1172 242,1138 Z',
};

/** A dose as the server's sentence words it: "3 × 1 mL, 3 mL total" / "3 injections". */
export const doseText = (d: { count?: string; volume?: string } | undefined): string => {
  const total = doseTotal(d);
  if (total) return `${d!.count} × ${d!.volume} mL, ${total} mL total`;
  return d?.count ? `${d.count} injections` : '';
};

/** A saved finding's answers as label/text rows, in its type's field order — unanswered ones left out. */
export const findingDetails = (type: string, values: FindingValues, options: Pick<ReportOptions, 'finding_fields' | 'hemostasis_methods' | 'ses_cd_rows'>): [string, string][] =>
  findingFieldsOf(options, type).flatMap((f): [string, string][] => {
    const v = values[f.id];
    let text = '';
    if (Array.isArray(v)) text = v.join(', ');
    else if (typeof v === 'boolean') text = v ? 'Yes' : '';
    else if (f.kind === 'range') {
      const r = (v ?? {}) as { from?: string; to?: string };
      text = r.from || r.to ? `${r.from || '?'}–${r.to || '?'}` : '';
    } else if (f.kind === 'dose') text = doseText(v as { count?: string; volume?: string } | undefined);
    else if (f.kind === 'hemostasis') text = hemostasisText(v, f.methods ?? options.hemostasis_methods);
    else if (f.kind === 'sescd') text = sesCdText(v, options.ses_cd_rows);
    else if (v !== undefined && v !== null) text = String(v);
    return text ? [[f.label, text]] : [];
  });

/** Impression / Summary from the findings (change requests #24 / #25): each finding's short `summary`, one per line. */
export const findingsImpression = (findings: readonly { summary: string }[]) => findings.map((f) => f.summary).filter(Boolean).join('\n');

/**
 * The impression after the findings changed from `before` to `after` (each `findingsImpression`): it follows them
 * while it is blank or still exactly what was filled in automatically; anything typed over it is left alone (null).
 */
export const followedImpression = (current: string, before: string, after: string): string | null =>
  after !== before && (!current.trim() || current === before) ? after : null;

/** "Repeat procedure in" choices (change request #26). */
const RECALL_INTERVALS: [number, RecallUnitEnum][] = [[3, 'months'], [6, 'months'], [1, 'years'], [3, 'years'], [5, 'years'], [7, 'years'], [10, 'years']];

/**
 * The dropdown's choices: the standard intervals, plus a report's own interval when it is not one of them (one saved
 * before the dropdown, e.g. 4 years), so it shows and stays until changed.
 */
export const recallChoices = (interval: number | null | undefined, unit: RecallUnitEnum | undefined) => {
  const u = unit ?? 'years';
  const choices = RECALL_INTERVALS.map(([n, v]) => ({ key: `${n} ${v}`, interval: n, unit: v, label: recallText(n, v) }));
  if (interval != null && !choices.some((c) => c.interval === interval && c.unit === u)) choices.push({ key: `${interval} ${u}`, interval, unit: u, label: recallText(interval, u) });
  return choices;
};
