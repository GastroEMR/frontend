import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { ConfirmationPopUp, CustomButton } from '../../../../components/common';
import { getSession } from '../../../auth/auth-storage';
import PermissionGate from '../../../auth/components/permission-gate';
import type { ReportRow } from '../../constants/report';
import { SignedStamp, SignerNameRow } from '../signature-card';
import { helperSx, reportCardSx, reportH3Sx } from './report-form-styles';

/** The report is the endoscopist's: the role the rail gives the Procedure step. */
const ROLE = 'MD';
const SIGN_PERMISSION = 'encounters.sign_procedure_report';

/**
 * Endoscopist signature: the signed-in user's name (read-only) and Sign while the report is open; once signed, the stamp and "Sign again"
 * (which asks first) — after close too, to recode while the visit is unbilled (the server refuses a billed one).
 */
export default function ReportSignature({ report, readOnly, ready, busy, onSign, onSignAgain }: {
  report: ReportRow; readOnly: boolean; ready: boolean; busy: boolean;
  onSign: () => void; onSignAgain: () => Promise<void>;
}) {
  const name = getSession()?.full_name ?? '';
  const [confirm, setConfirm] = useState(false);
  const signed = report.status === 'signed';
  return (
    <Box component="section" sx={reportCardSx}>
      <Typography component="h3" sx={{ ...reportH3Sx, mb: 0.5 }}>Endoscopist signature</Typography>
      <Typography sx={{ ...helperSx, mb: 1.25 }}>Signing files the report to the chart and closes the Procedure step.</Typography>
      {signed ? (
        <Box>
          <SignedStamp name={report.signed_name ?? ''} at={report.signed_at} role={ROLE} />
          <Box sx={{ mt: 1 }}><PermissionGate permission={SIGN_PERMISSION}><CustomButton variant="outline" loading={busy} onClick={() => setConfirm(true)}>Sign again</CustomButton></PermissionGate></Box>
        </Box>
      ) : readOnly ? (
        <Typography sx={helperSx}>Not signed.</Typography>
      ) : (
        <SignerNameRow value={name} onSign={onSign} ready={ready} signLabel="Sign" busy={busy} blockUntilReady permission={SIGN_PERMISSION} />
      )}
      <ConfirmationPopUp
        open={confirm} onClose={() => setConfirm(false)} loading={busy} confirmLabel="Sign again" title="Reopen the report?"
        message={`The signature of ${report.signed_name ?? 'the endoscopist'} is withdrawn and the report goes back to draft. The PDF already filed to the chart stays there.`}
        onConfirm={() => void onSignAgain().then(() => setConfirm(false))}
      />
    </Box>
  );
}
