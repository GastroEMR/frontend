import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { ConfirmationPopUp, MaterialSymbol } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import type { ProcedureFinding } from '../../../../sdk/schemas';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan } from '../../../auth/hooks/use-permissions';
import { palette } from '../../../../theme/palette';
import { COLON_DIAGRAM, COLON_REGIONS, EGD_DIAGRAM, EGD_REGIONS, findingDetails, type FindingValues, type ReportRow } from '../../constants/report';
import { MSG } from '../../constants/messages';
import { REPORT_PERMISSION } from '../../constants/permissions';
import type { ReportKind, useProcedureReport } from '../../hooks/use-procedure-report';
import FindingDrawer, { FindingDetailList } from './finding-drawer';
import { recordedCardSx } from './finding-drawer-styles';
import RegionDiagram from './region-diagram';
import { emptyBoxSx, fieldErrorSx, helperSx, reportCardSx, reportH3Sx, requiredMarkSx } from './report-form-styles';
import SigmoidDiagram from './sigmoid-diagram';

type Report = ReturnType<typeof useProcedureReport>;

const labelOf = (items: { id: string; label: string }[], id: string) => items.find((x) => x.id === id)?.label ?? id;

/**
 * The report's Findings card: a card per finding — "Finding n — segment — type", its answered fields, edit / delete (KAN-2035) — the diagram whose segments open the
 * drawer, and the drawer itself. The drawer stays mounted while it slides closed; `key` gives each opening a fresh form.
 */
export default function ReportFindings({ kind, report, rep, readOnly, error, onError, onSuccess }: {
  kind: ReportKind; report: ReportRow; rep: Report; readOnly: boolean;
  /** The inline required message ("Findings is required."), '' when none. */
  error: string;
  onError: (m: string) => void; onSuccess: (m: string) => void;
}) {
  const { options } = report;
  const [finding, setFinding] = useState<{ open: boolean; segment: string; editing: ProcedureFinding | null; key: number }>({ open: false, segment: '', editing: null, key: 0 });
  const [deleting, setDeleting] = useState<ProcedureFinding | null>(null);
  const openFinding = (segment: string, editing: ProcedureFinding | null) => setFinding((f) => ({ open: true, segment, editing, key: f.key + 1 }));
  const recorded = new Set(report.findings.map((f) => f.segment));
  // Diagram order, so two findings at one segment sit together (sort is stable: recording order within a segment).
  const segmentIndex = (id: string) => options.segments.findIndex((s) => s.id === id);
  const ordered = [...report.findings].sort((a, b) => segmentIndex(a.segment) - segmentIndex(b.segment));
  const sigmoid = kind === 'sigmoidoscopy';
  // The diagram is how a finding is added: shut for a role that may not write the report.
  const canWrite = useCan(REPORT_PERMISSION);
  const pickable = !readOnly && canWrite;
  const remove = () => {
    if (!deleting) return;
    rep.removeFinding(deleting.uuid)
      .then(() => { setDeleting(null); onSuccess(MSG.deleted('Finding')); })
      .catch((e) => onError(describeApiError(e, MSG.failedDelete('finding'))));
  };

  return (
    <Box component="section" sx={reportCardSx}>
      <Typography component="h3" sx={reportH3Sx}>Findings<Box component="span" sx={requiredMarkSx}>*</Box></Typography>
      {error && <Typography role="alert" sx={{ ...fieldErrorSx, mt: -0.5, mb: 1 }}>{error}</Typography>}
      <Box sx={{ display: 'grid', gap: 2, alignItems: 'start', gridTemplateColumns: { xs: '1fr', md: `minmax(0, 1fr) ${sigmoid ? 260 : 420}px` } }}>
        {/* Beside the diagram the list takes the diagram's height and scrolls (absolute, so it never stretches the row); stacked, it caps at 400px. */}
        <Box sx={{ alignSelf: 'stretch', position: 'relative' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', position: { md: 'absolute' }, inset: { md: 0 } }}>
          <Typography sx={{ ...helperSx, mb: 1.25 }}>Click a segment on the diagram to record findings at that location.</Typography>
          {report.findings.length === 0 ? <Box sx={emptyBoxSx}>No findings recorded yet</Box> : (
            <Box component="ol" sx={{ m: 0, p: 0, pr: 0.5, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto', minHeight: 0, maxHeight: { xs: 400, md: 'none' } }}>
              {ordered.map((f, i) => {
                const details = findingDetails(f.finding_type, (f.values ?? {}) as FindingValues, options);
                return (
                  <Box component="li" key={f.uuid} sx={recordedCardSx}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography component="h4" sx={{ flex: 1, fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
                        Finding {i + 1} — {labelOf(options.segments, f.segment)} — {labelOf(options.finding_types, f.finding_type)}
                      </Typography>
                      {!readOnly && <PermissionGate permission={REPORT_PERMISSION}><IconButton size="small" aria-label={`Edit finding ${i + 1}`} onClick={() => openFinding(f.segment, f)}><MaterialSymbol name="edit" size={18} /></IconButton></PermissionGate>}
                      {!readOnly && <PermissionGate permission={REPORT_PERMISSION}><IconButton size="small" aria-label={`Delete finding ${i + 1}`} onClick={() => setDeleting(f)}><MaterialSymbol name="delete" size={18} /></IconButton></PermissionGate>}
                    </Box>
                    {details.length > 0
                      ? <FindingDetailList details={details} sx={{ mt: 1, pt: 1, borderTop: `1px solid ${palette.neutral['10']}` }} />
                      : f.narrative && <Typography sx={{ mt: 0.5, fontSize: 12.5, color: palette.neutral['60'] }}>{f.narrative}</Typography>}
                  </Box>
                );
              })}
            </Box>
          )}
          </Box>
        </Box>
        {sigmoid
          ? <SigmoidDiagram segments={options.segments} recorded={recorded} disabled={!pickable} onPick={(segment) => openFinding(segment, null)} />
          : (
            <RegionDiagram
              {...(kind === 'egd' ? { diagram: EGD_DIAGRAM, regions: EGD_REGIONS, alt: 'Upper gastrointestinal anatomy' } : { diagram: COLON_DIAGRAM, regions: COLON_REGIONS, alt: 'Large intestine anatomy' })}
              segments={options.segments} recorded={recorded} disabled={!pickable} onPick={(segment) => openFinding(segment, null)}
            />
          )}
      </Box>

      {finding.key > 0 && (
        <FindingDrawer
          key={finding.key} open={finding.open} options={options} segment={finding.segment} editing={finding.editing}
          existing={report.findings.filter((f) => f.segment === finding.segment && f.uuid !== finding.editing?.uuid)}
          onClose={() => setFinding((f) => ({ ...f, open: false }))}
          onSubmit={(data: { segment: string; finding_type: string; values: FindingValues }) => (finding.editing ? rep.editFinding(finding.editing.uuid, data) : rep.addFinding(data))}
          // Edit reopens the drawer on that finding; Delete asks first, and the card leaves the list once it is gone.
          onEditExisting={pickable ? (f) => openFinding(f.segment, f) : undefined}
          onDeleteExisting={pickable ? setDeleting : undefined}
        />
      )}
      <ConfirmationPopUp
        open={deleting !== null} onClose={() => setDeleting(null)} loading={rep.isRemovingFinding} destructive confirmLabel="Delete"
        title="Delete this finding?" message="It leaves the report; the audit log keeps who deleted it and when." onConfirm={remove}
      />
    </Box>
  );
}
