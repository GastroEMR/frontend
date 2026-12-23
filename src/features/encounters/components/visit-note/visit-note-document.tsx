import { Box, Typography } from '@mui/material';
import type { AppointmentDetail, PatientVital, VisitCoding } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { columnLabel } from '../../../../lib/note-layout';
import { DATETIME_FORMAT } from '../../../../lib/formatters';
import { clinicTime } from '../../../schedule/data/clinic-time';
import { autoFieldValue, isAnswered, isTableValue } from '../../constants/visit-note-templates';
import type { VisitNoteFacts, VisitNoteTemplate, VisitNoteValue } from '../../constants/visit-note-templates';
import { displayAutoValue, visitVitalsGrid, vitalsGrid } from '../../data/note-values';
import { formatSignedAt, noteTitle, signerLabel } from '../../data/format';
import { sectionCardSx, sectionTitleSx } from '../styles';
import { signatureBoxSx, signatureMarkSx } from './visit-note-styles';
import { POINTER_LETTERS } from './visit-coding-schema';

const DASH = '—';

/** A table answer as the chart keeps it: the headings it was filled in under,
 *  and only the lines that hold something. */
export function FlowsheetPrint({ columns, rows, print = false }: { columns: string[]; rows: string[][]; print?: boolean }) {
  const filled = rows.filter((row) => row.some((cell) => (cell ?? '').trim() !== ''));
  if (!filled.length) return null;
  // Every column at once, whatever the sheet is wide: a flowsheet that scrolls
  // sideways hides readings, and on paper there is nothing to scroll with.
  const grid = {
    display: 'grid',
    gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
    gap: print ? 0.5 : 0.75, px: print ? 0.5 : 1,
    '& > *': { overflowWrap: 'anywhere' },
  } as const;
  return (
    <Box sx={{ mt: 0.5, border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px' }}>
      <Box>
        <Box sx={{ ...grid, py: 0.75, backgroundColor: palette.neutral['05'], borderBottom: `1px solid ${palette.neutral['10']}` }}>
          {columns.map((column) => (
            <Typography key={column} sx={{ fontSize: print ? 9.5 : 11.5, fontWeight: 600, color: palette.text.secondary }}>{columnLabel(column)}</Typography>
          ))}
        </Box>
        {filled.map((row, index) => (
          <Box key={index} sx={{ ...grid, py: 0.5, borderBottom: index < filled.length - 1 ? `1px solid ${palette.neutral['05']}` : 'none' }}>
            {columns.map((column, cell) => (
              <Typography key={column} sx={{ fontSize: print ? 10.5 : 13, color: palette.text.primary }}>{row[cell] || '—'}</Typography>
            ))}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** A vitals answer: its entries as a table, any typed line under it as text. */
export function VitalsAnswer({ value, print = false }: { value: string; print?: boolean }) {
  const { columns, rows, other } = vitalsGrid(value);
  return (
    <>
      {rows.length > 0 && <FlowsheetPrint columns={columns} rows={rows} print={print} />}
      {other.length > 0 && <Typography sx={{ fontSize: print ? 11.5 : 13.5, color: palette.text.primary, whiteSpace: 'pre-line', mt: rows.length ? 0.5 : 0 }}>{other.join('\n')}</Typography>}
    </>
  );
}

/** The rows that hold picked people, stored one name per line. */
const PEOPLE_CONTROLS = new Set<string>(['people', 'providers', 'clinicians']);

/** Picked people point-wise, one per bullet (KAN-2097): run together on one line they read as one name. */
function PeopleList({ value, bold, print }: { value: string; bold: boolean; print: boolean }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {value.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => (
        <Typography component="li" key={line} sx={{ fontSize: print ? 11.5 : 13.5, fontWeight: bold ? 600 : 400, color: palette.text.primary }}>{line}</Typography>
      ))}
    </Box>
  );
}

/** The paper voice of a section heading: type, not a bar. */
const printTitleSx = { fontSize: 12.5, fontWeight: 700, color: palette.text.primary } as const;

/** A section card in a drawer's own voice: its hairline and radius, no fill. */
const embeddedSectionSx = {
  ...sectionCardSx, p: '12px 16px', borderRadius: '10px', border: `1px solid ${palette.stroke['02']}`,
} as const;

/** One fact of the booking: its label above its value. */
function Fact({ label, value, print = false }: { label: string; value: string; print?: boolean }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: print ? 9.5 : 12, color: palette.text.secondary, mb: print ? 0.25 : 0.5 }}>{label}</Typography>
      <Typography sx={{ fontSize: print ? 11.5 : 13.5, fontWeight: 600, color: palette.text.primary }}>{value || DASH}</Typography>
    </Box>
  );
}

interface VisitNoteDocumentProps {
  /** Only what the Appointment Details card prints — so the patient portal's own appointment fits too (KAN-1890). */
  appointment: Pick<AppointmentDetail, 'start_datetime' | 'timezone' | 'appointment_type' | 'location' | 'provider' | 'reason'>;
  template: VisitNoteTemplate;
  values: Record<string, VisitNoteValue>;
  facts: VisitNoteFacts;
  /** Plain type for paper instead of cards for the screen. */
  print?: boolean;
  /** Inside another screen's card (a task's drawer): the answered sections only — the host shows the booking. */
  embedded?: boolean;
  /** The filed signature, printed under the note (KAN-1922). The screen's rail shows it itself. */
  signed?: { signed_name: string; signed_at: string | null; signer_role?: string } | null;
  /** The visit's billing codes (KAN-2621): they live beside the note, not in its answers. */
  coding?: Pick<VisitCoding, 'diagnoses' | 'lines'> | null;
  /** Every vital set taken at the visit (KAN-2621): its own section, whatever vitals field the template has. */
  vitals?: PatientVital[] | null;
}

const CODING_COLUMNS = ['CPT', 'Description', 'Units', 'Modifiers', 'Pointers'];
/**
 * A visit note read back as the document its template lays out — the Encounter
 * Summary's body, and what a Service Document task shows of the draft.
 *
 * Drawn twice from one definition: as cards on screen, and as plain type on
 * paper. `print` is a presentation switch rather than a second document — a
 * printout that says something different from the screen is how a chart and
 * its paper copy come to disagree.
 */
export default function VisitNoteDocument({ appointment, template, values, facts, print = false, embedded = false, signed = null, coding = null, vitals = null }: VisitNoteDocumentProps) {
  const vitalsGridOfVisit = vitals?.length ? visitVitalsGrid(vitals) : null;
  const diagnoses = [...(coding?.diagnoses ?? [])].sort((a, b) => a.sequence - b.sequence);
  const lines = coding?.lines ?? [];
  const start = clinicTime(appointment.start_datetime, appointment.timezone);
  // Only what was answered: a summary that prints every empty question is a
  // page the reader has to sift for the four lines that were written.
  const written = template.sections
    .map((section) => ({
      ...section,
      // A header row prints whatever the visit says; the rest print only when
      // somebody wrote in them.
      fields: section.fields.filter((field) => (field.type === 'auto'
        ? Boolean(autoFieldValue(field, values, facts))
        : isAnswered(values[field.key]))),
    }))
    .filter((section) => section.fields.length > 0);

  const sectionSx = print ? { mb: 1.5, breakInside: 'avoid' } : embedded ? embeddedSectionSx : sectionCardSx;

  return (
    <>
      {!embedded && (
        <>
          <Typography
            component="h2"
            sx={{ fontSize: print ? 15 : 17, fontWeight: print ? 700 : 600, color: palette.text.primary, mb: print ? 1.5 : 2 }}
          >
            {noteTitle(template.title)}
          </Typography>

          <Box component="section" sx={print ? { mb: 2, breakInside: 'avoid' } : sectionCardSx}>
            <Typography component="h3" sx={print ? printTitleSx : sectionTitleSx}>Appointment Details</Typography>
            {/* Five facts across only on a wide pane (and on paper); three, then two, as it narrows. */}
            <Box sx={{ display: 'grid', gridTemplateColumns: print ? 'repeat(5, minmax(0, 1fr))' : { xs: '1fr 1fr', lg: 'repeat(3, minmax(0, 1fr))', xl: 'repeat(5, minmax(0, 1fr))' }, columnGap: print ? 1 : 3, rowGap: print ? 1 : 2, mt: print ? 0.75 : 1.5 }}>
              <Fact label="Service Type" value={appointment.appointment_type?.name ?? ''} print={print} />
              <Fact label="Location" value={appointment.location?.name ?? ''} print={print} />
              <Fact label="Note Type" value={template.title} print={print} />
              <Fact label="Service Date & Time" value={start.format(DATETIME_FORMAT)} print={print} />
              <Fact label="Provider" value={appointment.provider.name} print={print} />
            </Box>
            <Box sx={{ mt: print ? 1 : 2 }}>
              <Fact label="Reason For Visit" value={appointment.reason} print={print} />
            </Box>
          </Box>
        </>
      )}

      {written.map((section) => (
        <Box component="section" key={section.id} sx={sectionSx}>
          {/* A heading only where the template gave one: the header rows sit in
              a section of their own, and an empty bar over them reads as a
              title somebody forgot to type. */}
          {section.title && (
            <Typography component="h3" sx={print ? printTitleSx : sectionTitleSx}>{section.title}</Typography>
          )}
          {section.note && (
            <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5, color: palette.text.secondary }}>
              {section.note.split('\n').filter((line) => line.trim() !== '').map((line) => (
                <Typography component="li" key={line} sx={{ fontSize: print ? 10.5 : 12.5 }}>{line}</Typography>
              ))}
            </Box>
          )}
          <Box sx={{ mt: print ? 0.5 : 1.5, display: 'flex', flexDirection: 'column', gap: print ? 0.75 : 2 }}>
            {section.fields.map((field) => (
              <Box key={field.key}>
                {!field.labelHidden && (
                  <Typography sx={{ fontSize: print ? 9.5 : 12, color: palette.text.secondary, mb: print ? 0 : 0.5 }}>{field.label}</Typography>
                )}
                {PEOPLE_CONTROLS.has(field.control ?? '') ? (
                  <PeopleList
                    value={field.type === 'auto' ? autoFieldValue(field, values, facts) : String(values[field.key] ?? '')}
                    bold={field.type === 'auto'}
                    print={print}
                  />
                ) : field.type === 'auto' ? (
                  <Typography sx={{ fontSize: print ? 11.5 : 13.5, fontWeight: 600, color: palette.text.primary }}>
                    {displayAutoValue(field, autoFieldValue(field, values, facts))}
                  </Typography>
                ) : isTableValue(values[field.key]) ? (
                  // A flowsheet prints as the grid it was filled in on;
                  // flattened to a sentence it stops being readable.
                  <FlowsheetPrint columns={field.columns ?? []} rows={values[field.key] as string[][]} print={print} />
                ) : field.control === 'vitals' ? (
                  <VitalsAnswer value={String(values[field.key] ?? '')} print={print} />
                ) : (
                  <Typography sx={{ fontSize: print ? 11.5 : 13.5, color: palette.text.primary, whiteSpace: 'pre-line' }}>
                    {field.type === 'date' ? displayAutoValue(field, values[field.key] as string) : values[field.key] as string}
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        </Box>
      ))}

      {vitalsGridOfVisit && (
        <Box component="section" sx={sectionSx}>
          <Typography component="h3" sx={print ? printTitleSx : sectionTitleSx}>Vitals</Typography>
          <Box sx={{ mt: print ? 0.5 : 1.5 }}>
            <FlowsheetPrint columns={vitalsGridOfVisit.columns} rows={vitalsGridOfVisit.rows} print={print} />
          </Box>
        </Box>
      )}

      {(diagnoses.length > 0 || lines.length > 0) && (
        <Box component="section" sx={sectionSx}>
          <Typography component="h3" sx={print ? printTitleSx : sectionTitleSx}>Coding</Typography>
          <Box sx={{ mt: print ? 0.5 : 1.5, display: 'flex', flexDirection: 'column', gap: print ? 0.75 : 2 }}>
            {diagnoses.length > 0 && (
              <Box>
                <Typography sx={{ fontSize: print ? 9.5 : 12, color: palette.text.secondary, mb: print ? 0 : 0.5 }}>Diagnoses (ICD-10)</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {diagnoses.map((d, index) => (
                    <Typography component="li" key={d.code} sx={{ fontSize: print ? 11.5 : 13.5, color: palette.text.primary }}>
                      {POINTER_LETTERS[index]}. {d.code_value} - {d.description}
                    </Typography>
                  ))}
                </Box>
              </Box>
            )}
            {lines.length > 0 && (
              <Box>
                <Typography sx={{ fontSize: print ? 9.5 : 12, color: palette.text.secondary, mb: print ? 0 : 0.5 }}>Procedures CPT</Typography>
                <FlowsheetPrint
                  columns={CODING_COLUMNS}
                  rows={lines.map((line) => [
                    line.code, line.description, String(Number(line.units) || 1), line.modifiers.join(', '),
                    line.diagnosis_pointers.map((n) => POINTER_LETTERS[n - 1] ?? '').join(', '),
                  ])}
                  print={print}
                />
              </Box>
            )}
          </Box>
        </Box>
      )}

      {signed && (
        // Set apart from the note's own sections by clear space above it and
        // the mark boxed — the sign-off is not one more answer.
        <Box component="section" sx={{ ...sectionSx, mt: print ? 3 : 2 }}>
          <Typography component="h3" sx={print ? printTitleSx : sectionTitleSx}>Signatures</Typography>
          {/* A block sized to its content, not inline-block: html2canvas paints an
              inline-block's background over its own block children, so the PDF
              showed the box empty while the preview showed the signature (KAN-1931). */}
          <Box sx={{ ...signatureBoxSx, mt: print ? 0.75 : 1, p: print ? 1.25 : 1.5, minHeight: 0, width: 'fit-content', maxWidth: '100%' }}>
            <Typography sx={{ ...signatureMarkSx, fontSize: print ? 20 : 24, pb: 0.5, mb: 0.5 }}>{signed.signed_name}</Typography>
            <Typography sx={{ fontSize: print ? 11.5 : 13.5, fontWeight: 600, color: palette.text.primary }}>
              Signed by {signerLabel(signed.signed_name, signed.signer_role)}
            </Typography>
            <Typography sx={{ fontSize: print ? 9.5 : 12, color: palette.text.secondary }}>{formatSignedAt(signed.signed_at) || DASH}</Typography>
          </Box>
        </Box>
      )}
    </>
  );
}
