import { Box, Typography } from '@mui/material';
import { useObjectUrl } from '../../../../hooks/use-object-url';
import { getEncountersProcedureReportPhotosContentRetrieveUrl, useEncountersProcedureLogsList } from '../../../../sdk/encounters';
import type { EncounterDetail, ProcedurePhoto } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { onReport, type LogRow } from '../../constants/logs';
import { defaultReportKind } from '../../hooks/use-procedure-report';
import { BBPS_TYPE, bbpsTotal, findingDetails, recallText, type FindingValues, type ReportRow } from '../../constants/report';
import PrintSheet, { PrintHeader, PrintSection, PrintSignature } from '../print-sheet';
import { printLabelSx } from '../styles';

const rowLabelSx = { width: '2.2in', py: 0.4, pr: 1.5, color: palette.text.secondary, verticalAlign: 'top', fontSize: 11.5 } as const;
const rowValueSx = { py: 0.4, verticalAlign: 'top', fontSize: 12, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' } as const;
const emptySx = { fontSize: 11.5, color: palette.text.secondary } as const;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <tr>
      <Box component="td" sx={rowLabelSx}>{label}</Box>
      <Box component="td" sx={rowValueSx}>{value || '—'}</Box>
    </tr>
  );
}

const photoLine = `1px solid ${palette.neutral['10']}`;
/** Two to a row, each whole (`contain`, never cropped) and large enough to read on paper. */
const PHOTO_HEIGHT = '2.5in';

/** One photo on paper, boxed by a fine line: fetched behind auth; the sheet waits (`data-pending`) until it has painted or failed. */
function PrintPhoto({ path, caption }: { path: string; caption: string }) {
  const { url, error } = useObjectUrl(path);
  return (
    <Box data-pending={!url && !error ? '' : undefined} sx={{ border: photoLine, borderRadius: '6px', breakInside: 'avoid' }}>
      {url ? <Box component="img" src={url} alt={caption} sx={{ width: '100%', height: PHOTO_HEIGHT, objectFit: 'contain', display: 'block', p: 0.75, boxSizing: 'border-box' }} />
        : <Box sx={{ height: PHOTO_HEIGHT, backgroundColor: palette.neutral['05'], borderRadius: '6px 6px 0 0' }} />}
      <Typography sx={{ ...printLabelSx, mb: 0, px: 1, py: 0.5, borderTop: photoLine, overflowWrap: 'anywhere' }}>{caption}</Typography>
    </Box>
  );
}

/** The report's biopsies (`specimens` rows): label, location, instruments — read for the sheet, which waits for them. */
function Biopsies({ encounterUuid, kind, home }: { encounterUuid: string; kind: string; home: string }) {
  const query = useEncountersProcedureLogsList(encounterUuid, 'specimens');
  const rows = ((query.data?.data ?? []) as unknown as LogRow[]).filter((r) => onReport(r, kind, home));
  return (
    <PrintSection title="Biopsies / Specimens" pending={query.isPending}>
      {query.isError ? <Typography sx={emptySx}>The biopsies could not be read for this printout.</Typography>
        : rows.length === 0 ? <Typography sx={emptySx}>No biopsies recorded.</Typography> : (
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
            {rows.map((r) => (
              // "Sigmoid colon · Cold forceps": where it was taken, with what, then Pathology's site / lab. The transit status is Pathology's, not the report's.
              <Row
                key={r.uuid} label={`Biopsy ${String(r.label || '—')}${r.pot ? ` · Pot ${String(r.pot)}` : ''}`}
                value={[r.segment_label, ((r.instrument_names ?? []) as string[]).join(', '), r.site, r.lab].filter(Boolean).map(String).join(' · ')}
              />
            ))}
          </tbody></Box>
        )}
    </PrintSection>
  );
}

/**
 * The report on the practice letterhead — printed, downloaded, or filed to the chart. Everything the screen
 * records is here: each finding's sentence with the answers behind it, the biopsies, the photos and the signature.
 */
export default function ReportPrintSheet({ encounter, report, onDone }: { encounter: EncounterDetail; report: ReportRow; onDone: (pdf: Blob | null) => void }) {
  const bbps = [
    ...report.options.bbps_segments.filter((s) => report.bbps[s.key] != null).map((s) => `${s.label.split(' (')[0]} ${report.bbps[s.key]}`),
    `total ${bbpsTotal(report.bbps)}/9`,
  ].join(', ');
  const details = report.options.details.map((d) => [d.label, report.details?.[d.key] ?? ''] as const).filter(([, v]) => v);
  const recommendations = [
    ...report.options.recommendations.filter((r) => report.recommendations.includes(r.id)).map((r) => r.label),
    ...(report.recall_interval ? [`Repeat procedure in ${recallText(report.recall_interval, report.recall_unit)}`] : []),
    ...report.custom_recommendations,
  ];
  const photos = report.photos as readonly ProcedurePhoto[];
  return (
    <PrintSheet onDone={onDone}>
      <PrintHeader title={`${report.kind === 'egd' ? 'EGD' : report.kind === 'sigmoidoscopy' ? 'Sigmoidoscopy' : 'Colonoscopy'} report`} encounter={encounter} />
      <PrintSection title="Procedure">
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}><tbody>
          <Row label="Procedures performed" value={report.procedures_performed.map((p) => `${[p.code, ...(p.modifier ?? '').split(',').filter(Boolean)].join('-')} ${p.label ?? ''}`.trim()).join(', ')} />
          <Row label="Modifiers" value={report.modifiers.join(', ')} />
          <Row label="Indication" value={report.indication ?? ''} />
          <Row label="ICD-10" value={report.icd_details.map((c) => `${c.code} ${c.description}`).join('; ')} />
          {report.prep_type && <Row label="Bowel preparation" value={report.prep_type === BBPS_TYPE ? `${report.prep_type} — ${bbps}` : `${report.prep_type}${report.prep_quality ? ` — ${report.prep_quality}` : ''}`} />}
          {details.map(([l, v]) => <Row key={l} label={l} value={String(v)} />)}
          <Row label="Blood loss" value={`${report.blood_loss ?? ''}${report.blood_loss_ml != null && report.blood_loss !== 'None' ? ` (${report.blood_loss_ml} mL)` : ''}`} />
          <Row label="Complications" value={report.complications ?? ''} />
        </tbody></Box>
      </PrintSection>
      <PrintSection title="Findings">
        {report.findings.length === 0 ? <Typography sx={emptySx}>No findings recorded.</Typography> : (
          <Box component="ol" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {report.findings.map((f) => {
              const answers = findingDetails(f.finding_type, (f.values ?? {}) as FindingValues, report.options);
              return (
                <Box component="li" key={f.uuid} sx={{ fontSize: 12, breakInside: 'avoid' }}>
                  <Typography sx={{ fontSize: 12 }}>{f.narrative}</Typography>
                  {answers.length > 0 && (
                    <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', mt: 0.25 }}><tbody>
                      {answers.map(([label, value]) => <Row key={label} label={label} value={value} />)}
                    </tbody></Box>
                  )}
                </Box>
              );
            })}
          </Box>
        )}
      </PrintSection>
      <Biopsies encounterUuid={encounter.uuid} kind={report.kind} home={defaultReportKind(encounter)} />
      <PrintSection title="Impression">
        <Typography sx={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>{report.impression || '—'}</Typography>
      </PrintSection>
      <PrintSection title="Recommendations">
        {recommendations.length === 0 ? <Typography sx={emptySx}>None.</Typography> : (
          <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 12 }}>{recommendations.map((r, i) => <li key={`${i}-${r}`}>{r}</li>)}</Box>
        )}
      </PrintSection>
      {photos.length > 0 && (
        <PrintSection title="Procedure photos">
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
            {photos.map((p) => (
              <PrintPhoto key={p.uuid} path={getEncountersProcedureReportPhotosContentRetrieveUrl(encounter.uuid, p.uuid)} caption={p.caption || `Photo ${p.position}`} />
            ))}
          </Box>
        </PrintSection>
      )}
      {report.status === 'signed' && (
        <Box sx={{ mt: 3, maxWidth: '3.5in' }}>
          <PrintSignature heading="Endoscopist signature" name={report.signed_name ?? ''} role="MD" at={report.signed_at} />
        </Box>
      )}
    </PrintSheet>
  );
}
