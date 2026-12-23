import { Fragment } from 'react';
import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { formatDate, formatDateTime, formatPhoneNumber } from '../../../lib/formatters';
import type { EncounterDetail } from '../../../sdk/schemas';
import { palette } from '../../../theme/palette';
import { anticoagulantResumeText, dischargeSheetOf, fillParagraph, isBlank, isVisible, type ConsentPrint } from '../data/spec-values';
import type { DocSpec, DocValues } from '../types';
import PrintSheet, { PrintHeader, PrintSection, PrintSignature } from './print-sheet';
import { printLabelSx as labelSx } from './styles';

export interface PrintJob {
  spec: DocSpec;
  values: DocValues;
  signed?: { name: string; at: string; role: string } | null;
  /** The patient's mark on a consent: a drawn image (by its signature route) or the typed name. */
  patient?: { name: string; at: string; imagePath: string | null; atCheckIn?: boolean; signedBy?: string } | null;
  /** The consent wording the document quotes (the patient consent), printed ahead of its answers. */
  quote?: ConsentPrint['quote'];
  /** A `lines` field's items by key, printed in place of the spec's. */
  lines?: Record<string, string[]>;
}

const show = (value: unknown, options?: { value: string; label: string }[], type?: string): string => {
  if (isBlank(value)) return '—';
  if (type === 'time' && typeof value === 'string') return dayjs(`2000-01-01T${value.slice(0, 5)}`).format('h:mm A'); // as the form shows it (KAN-1988)
  if (type === 'date') return formatDate(String(value));
  if (type === 'datetime') return formatDateTime(String(value));
  if (value === true) return 'Yes';
  if (Array.isArray(value)) return value.length ? value.map((v) => options?.find((o) => o.value === v)?.label ?? String(v)).join(', ') : '—';
  if (typeof value === 'object') return '—';
  return options?.find((o) => o.value === value)?.label ?? String(value);
};

/** Long answers take the full row; short ones sit two to a row. */
const WIDE = new Set(['checks', 'textarea', 'lines']);
/** The checklist's hidden json field holding the chart's allergies; it prints as a list, three per line (paper has no tooltip, so long ones wrap). */
const CHART_ALLERGIES = 'chartAllergies';

const textSx = { fontSize: 12, lineHeight: 1.45 };

function PrintList({ title, items }: { title: string; items: string[] }) {
  return (
    <PrintSection title={title}>
      <Box component="ul" sx={{ m: 0, pl: 2 }}>
        {items.map((line) => <Typography component="li" key={line} sx={textSx}>{line}</Typography>)}
      </Box>
    </PrintSection>
  );
}

/**
 * What the discharge screen shows beside its answers (KAN-2066): the procedure's Activity / Diet /
 * Warning-signs lists before the additional instructions, and the anticoagulant statement after its answers.
 */
function DischargeExtras({ before, after, spec, values, encounter }: { before?: string; after?: string; spec: DocSpec; values: DocValues; encounter: EncounterDetail }) {
  const sheet = dischargeSheetOf(spec, encounter);
  if (before === 'additional' && sheet) {
    return (
      <>
        <PrintList title="Activity restrictions" items={sheet.activity} />
        <PrintList title="Diet instructions" items={sheet.diet} />
        <PrintList title="Warning signs — call or seek care if:" items={sheet.warnings} />
      </>
    );
  }
  const block = spec.anticoagulant_block;
  // The anticoagulant sits in Additional instructions since change request #29 (its own card before).
  if (block && values.anticoagulant === 'yes' && spec.sections.some((s) => s.id === after && s.fields.some((f) => f.key === 'anticoagulant'))) {
    return (
      <PrintSection title={block.title}>
        <Typography sx={textSx}>{block.records.replace('{drug}', String(values.anticoagulantDrug || 'an anticoagulant'))}</Typography>
        <Typography sx={textSx}><strong>{anticoagulantResumeText(block, values, formatDate) ?? `${block.resume} ________.`}</strong></Typography>
        <Typography sx={{ ...textSx, mt: 0.5 }}>{block.contact}</Typography>
      </PrintSection>
    );
  }
  return null;
}

/** One form document on the practice letterhead: a patient box, then every visible answer section by section, then the signature. */
export default function DocumentPrintSheet({ encounter, job, onDone }: { encounter: EncounterDetail; job: PrintJob; onDone: (pdf: Blob | null) => void }) {
  return (
    <PrintSheet onDone={onDone}>
      <PrintHeader title={job.spec.title} encounter={encounter} />
      {job.quote && (
        <PrintSection title={`${job.quote.title} · Version ${job.quote.version}`}>
          {job.quote.paragraphs.map((text, i) => (
            <Typography key={i} sx={{ fontSize: 11.5, lineHeight: 1.6, mb: 0.75 }}>{text}</Typography>
          ))}
        </PrintSection>
      )}
      {job.spec.sections.map((section) => {
        const fields = section.fields.filter((f) => (!f.hidden && f.type !== 'json' || f.key === CHART_ALLERGIES) && isVisible(f, job.values));
        const lead = <DischargeExtras before={section.id} spec={job.spec} values={job.values} encounter={encounter} />;
        const extras = <DischargeExtras after={section.id} spec={job.spec} values={job.values} encounter={encounter} />;
        if (!fields.length && !section.paragraphs?.length) return <Fragment key={section.id}>{lead}{extras}</Fragment>;
        return (
          <Fragment key={section.id}>
          {lead}
          <PrintSection title={section.title}>
              {section.paragraphs?.map((text, i) => (
                <Typography key={i} sx={{ fontSize: 11.5, lineHeight: 1.6, mb: 0.75 }}>{fillParagraph(text, job.values)}</Typography>
              ))}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 2.5, rowGap: 1 }}>
                {fields.map((f) => {
                  if (f.type === 'lines' || f.key === CHART_ALLERGIES) {
                    const chart = f.key === CHART_ALLERGIES;
                    const saved = job.values[f.key];
                    const items = chart ? (Array.isArray(saved) ? (saved as string[]).slice(0, 10) : []) : job.lines?.[f.key] ?? f.items ?? [];
                    const none = chart ? 'None recorded' : 'None ordered';
                    // KAN-2014: an order set prints as the screen shows it — one item per line, two across when long.
                    return (
                      <Box key={f.key} sx={{ gridColumn: '1 / -1', minWidth: 0 }}>
                        <Typography sx={labelSx}>{f.label}</Typography>
                        <Box component="ul" sx={{ m: 0, pl: 2, listStyleType: 'disc', display: 'grid', columnGap: 2.5, gridTemplateColumns: chart ? 'repeat(3, minmax(0, 1fr))' : items.length > 6 ? 'repeat(2, minmax(0, 1fr))' : '1fr' }}>
                          {!items.length && <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{none}</Typography>}
                          {items.map((line) => <Typography component="li" key={line} sx={{ fontSize: 12, lineHeight: 1.45 }}>{line}</Typography>)}
                        </Box>
                      </Box>
                    );
                  }
                  const value = show(job.values[f.key], f.options, f.type);
                  return (
                    <Box key={f.key} sx={{ gridColumn: WIDE.has(f.type) || value.length > 60 ? '1 / -1' : undefined, minWidth: 0 }}>
                      <Typography sx={labelSx}>{f.label}</Typography>
                      <Typography sx={{ fontSize: 12, lineHeight: 1.45, color: value === '—' ? palette.text.secondary : palette.text.primary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value}</Typography>
                    </Box>
                  );
                })}
              </Box>
          </PrintSection>
          {extras}
          </Fragment>
        );
      })}
      {!!job.spec.follow_up?.length && (
        <PrintSection title="Results and contact">
          {job.spec.follow_up.map((f) => (
            <Typography key={f.term} sx={{ fontSize: 12, lineHeight: 1.45, mb: 0.5 }}><strong>{f.term}:</strong> {f.text.replace('{phone}', formatPhoneNumber(encounter.practice_phone ?? '') || 'the practice')}</Typography>
          ))}
        </PrintSection>
      )}
      {(job.signed || job.patient) && (
        <Box sx={{ mt: 3, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 4 }}>
          {job.patient && (
            <PrintSignature
              heading={`${job.spec.signature?.patient_heading ?? 'Patient signature'}${job.patient.atCheckIn ? ' (signed at check-in)' : ''}`}
              name={job.patient.name} at={job.patient.at} imagePath={job.patient.imagePath} signedBy={job.patient.signedBy}
            />
          )}
          {job.signed && (
            <PrintSignature heading={job.spec.signature?.heading ?? 'Signed electronically by'} name={job.signed.name} role={job.signed.role} at={job.signed.at} />
          )}
        </Box>
      )}
    </PrintSheet>
  );
}
