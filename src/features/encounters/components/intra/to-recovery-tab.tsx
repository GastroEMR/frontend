import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CardSkeleton, ConfirmationPopUp, CustomButton, CustomCheckbox, MaterialSymbol } from '../../../../components/common';
import { describeApiError } from '../../../../lib/api-error';
import type { EncounterDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { getSession } from '../../../auth/auth-storage';
import PermissionGate from '../../../auth/components/permission-gate';
import { useCan } from '../../../auth/hooks/use-permissions';
import { ALDRETE_THRESHOLD, LOGS, type LogRow } from '../../constants/logs';
import { MSG } from '../../constants/messages';
import { DOC_SAVE_PERMISSION, DOC_SIGN_PERMISSION } from '../../constants/permissions';
import { fieldsOf, seedValues } from '../../data/spec-values';
import { useEncounterDocument } from '../../hooks/use-encounter-document';
import { useEncounterLog } from '../../hooks/use-encounter-log';
import { formatSignedAt } from '../../data/format';
import { captionSx, helperSx, sectionCardSx, sectionTitleSx, signedNameSx } from '../styles';
import { panelSx, scoreTone, thresholdBadgeSx } from './to-recovery-styles';

interface ToRecoveryTabProps {
  encounter: EncounterDetail;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
  onSigned: () => void;
}

/** The criterion the tab checks against the score itself; the others are the nurse's judgement. */
const ALDRETE_CRITERION = 'aldrete';

/**
 * Intra's Discharge tab (design "Patient Discharge Status"): the criteria (the spec's `criteria` options), the
 * latest Discharge-phase Aldrete with its threshold badge, the one decision — "Ready to Discharge from Procedure
 * Room", which opens only once that Aldrete is 8 or above — and Sign & Save, which stays shut until the box is
 * ticked and the score still holds. The server holds both gates (`ALDRETE_BELOW_THRESHOLD`, on approving and on signing).
 */
export default function ToRecoveryTab({ encounter, onError, onSuccess, onSigned }: ToRecoveryTabProps) {
  const doc = useEncounterDocument(encounter.uuid, 'to-recovery');
  const aldrete = useEncounterLog(encounter.uuid, 'aldrete');
  const [busy, setBusy] = useState(false);
  // The tick as it is being saved; otherwise the server's answer (so a failed save puts the box back).
  const [pending, setPending] = useState<boolean | null>(null);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const name = getSession()?.full_name || 'Staff';
  const canSave = useCan(DOC_SAVE_PERMISSION['to-recovery']);

  if (doc.isLoading || !doc.spec || !doc.document) return <CardSkeleton fields={5} />;
  const { document, spec } = doc;
  const fields = fieldsOf(spec);
  const criteria = fields.find((f) => f.key === 'criteria')?.options ?? [];
  const readyField = fields.find((f) => f.key === 'ready');
  const signed = document.status === 'signed';
  const readOnly = signed || encounter.status === 'closed';
  // Only a Discharge-phase score says anything about leaving the room (the server's `latest_aldrete`).
  const latest = [...aldrete.rows].reverse().find(LOGS.aldrete.latest as (r: LogRow) => boolean) ?? null;
  const total = latest ? Number(latest.total) : null;
  const meets = total !== null && total >= ALDRETE_THRESHOLD;
  const ready = pending ?? Boolean(doc.values?.ready);
  const tone = scoreTone(meets);

  const setReady = async (next: boolean) => {
    setPending(next);
    try {
      await doc.save({ ...seedValues(spec, doc.values), ready: next });
      onSuccess(next ? MSG.dischargeApproved : MSG.dischargeApprovalRemoved);
    } catch (e) { onError(describeApiError(e, MSG.failedSave('document'))); } finally { setPending(null); }
  };
  const sign = async () => {
    setBusy(true);
    try { await doc.sign(); onSuccess(MSG.signed(spec.title)); onSigned(); } catch (e) { onError(describeApiError(e, MSG.failedSign('document'))); } finally { setBusy(false); }
  };
  const signAgain = async () => {
    setBusy(true);
    try { await doc.unsign(); setConfirmReopen(false); onSuccess(MSG.reopened(spec.title)); } catch (e) { onError(describeApiError(e, MSG.failedReopen('document'))); } finally { setBusy(false); }
  };

  // Why Sign & Save is shut, in the order a nurse fixes it: score first, then the decision.
  const blockers = [
    aldrete.isLoading ? null : total === null ? 'Record an Aldrete score (Aldrete tab).' : !meets ? `Latest Aldrete is ${total}/10 — record a new score of ${ALDRETE_THRESHOLD} or more (Aldrete tab).` : null,
    ready ? null : `Tick “${readyField?.label ?? 'Ready to Discharge from Procedure Room'}”.`,
  ].filter((x): x is string => Boolean(x));

  return (
    <Box component="section" sx={sectionCardSx}>
      <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1.25 }}>Patient Discharge Status</Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 260px' }, alignItems: 'start' }}>
        <Box sx={panelSx}>
          <Typography sx={{ ...helperSx, fontWeight: 600, mb: 1 }}>Discharge Criteria Checklist</Typography>
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.75 }}>
            {criteria.map((c) => (
              // Only the Aldrete line is known here (tick or warning); the rest are the nurse's judgement (a dot).
              <Box component="li" key={c.value} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 14, color: palette.text.primary }}>
                {c.value === ALDRETE_CRITERION && aldrete.isLoading
                  ? <Skeleton variant="circular" width={18} height={18} />
                  : c.value === ALDRETE_CRITERION
                  ? <MaterialSymbol name={meets ? 'check_circle' : 'error'} size={18} color={tone.fg} />
                  : <Box component="span" sx={{ width: 18, display: 'inline-flex', justifyContent: 'center' }}><Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: palette.neutral['40'] }} /></Box>}
                {c.label}
              </Box>
            ))}
          </Box>
        </Box>
        <Box sx={{ ...panelSx, borderColor: total === null ? palette.neutral['10'] : tone.line, backgroundColor: total === null ? palette.solid.white : tone.bg }}>
          <Typography sx={helperSx}>Latest Aldrete Score</Typography>
          <Typography sx={{ fontSize: 22, fontWeight: 700, color: palette.text.primary, lineHeight: 1.3 }}>{aldrete.isLoading ? <Skeleton variant="text" width={140} /> : total === null ? 'Not yet assessed' : `${total}/10 points`}</Typography>
          {aldrete.isLoading && <Skeleton variant="rounded" width={120} height={22} sx={{ borderRadius: 999 }} />}
          {total !== null && <Typography component="span" sx={thresholdBadgeSx(tone)}>{meets ? 'Meets Threshold' : 'Below Threshold'}</Typography>}
          <Typography sx={{ ...captionSx, mt: 0.75 }}>Discharge needs {ALDRETE_THRESHOLD} or more.</Typography>
        </Box>
      </Box>

      {signed ? (
        // Signed: one panel — the decision, the signature, when; "Sign again" reopens it.
        <Box sx={{ ...panelSx, mt: 2, borderColor: palette.positive['70'], backgroundColor: palette.positive['01'], display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: palette.positive['70'] }}>
              <MaterialSymbol name="check_circle" size={18} color={palette.positive['70']} />
              <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'inherit' }}>{readyField?.label}</Typography>
            </Box>
            <Typography sx={signedNameSx}>{document.signed_name}</Typography>
            <Typography sx={captionSx}>Signed electronically{document.signed_at ? ` · ${formatSignedAt(document.signed_at)}` : ''}</Typography>
          </Box>
          {encounter.status !== 'closed' && <PermissionGate permission={DOC_SIGN_PERMISSION['to-recovery']}><CustomButton variant="outline" loading={busy} onClick={() => setConfirmReopen(true)}>Sign again</CustomButton></PermissionGate>}
        </Box>
      ) : (
        <>
          {/* The one decision, as a card that turns green once ticked (the signed panel's colours). */}
          <Box sx={{ ...panelSx, mt: 2, borderColor: ready ? palette.positive['70'] : palette.neutral['10'], backgroundColor: ready ? palette.positive['01'] : palette.solid.white, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ minWidth: 0 }}>
              {/* Approval waits for a dischargeable Aldrete (the server refuses it too); withdrawing it never does. */}
              <CustomCheckbox label={readyField?.label ?? ''} checked={ready} disabled={readOnly || !canSave || pending !== null || (!ready && !meets)} onChange={(checked) => void setReady(checked)} />
              <Typography sx={{ ...helperSx, color: ready ? palette.positive['70'] : palette.text.secondary, ml: 3.5 }}>
                {ready ? '✓ Patient approved for discharge'
                  : meets ? 'Tick once the patient meets the criteria above.'
                    : `Available once the latest Aldrete is ${ALDRETE_THRESHOLD} or more.`}
              </Typography>
            </Box>
            {document.updated_at && <Typography sx={captionSx}>Last updated: {formatSignedAt(document.updated_at)}</Typography>}
          </Box>
          {!readOnly && (
            <Box sx={{ mt: 2, pt: 1.5, borderTop: `1px solid ${palette.neutral['10']}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
              <Box sx={{ minWidth: 0 }}>
                {blockers.length ? (
                  <Box role="status">
                    <Typography sx={{ ...helperSx, fontWeight: 600, color: palette.warning['70'] }}>Before you can sign:</Typography>
                    {blockers.map((b) => <Typography key={b} sx={{ ...helperSx, color: palette.warning['70'] }}>• {b}</Typography>)}
                  </Box>
                ) : (
                  <Typography sx={helperSx}>Sign &amp; Save files this as {name}, with the time it is signed.</Typography>
                )}
              </Box>
              <PermissionGate permission={DOC_SIGN_PERMISSION['to-recovery']}>
                <CustomButton loading={busy || doc.isSaving || doc.isSigning} disabled={blockers.length > 0 || aldrete.isLoading} onClick={() => void sign()}>Sign &amp; Save</CustomButton>
              </PermissionGate>
            </Box>
          )}
        </>
      )}
      <ConfirmationPopUp
        open={confirmReopen} onClose={() => setConfirmReopen(false)} loading={busy} confirmLabel="Sign again"
        title={`Reopen ${spec.title.toLowerCase()}?`}
        message={`The signature${document.signed_name ? ` of ${document.signed_name}` : ''} is withdrawn and the patient is no longer cleared to leave the procedure room until it is signed again.`}
        onConfirm={() => void signAgain()}
      />
    </Box>
  );
}
