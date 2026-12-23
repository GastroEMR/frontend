import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomDialog, DataTable, MaterialSymbol, type DataTableColumn } from '../../../../components/common';
import { formatDate, formatDateTime, formatMoney } from '../../../../lib/formatters';
import type { ClaimEob, RemitAdjustment } from '../../../../sdk/schemas';
import { openClaimEobPdf, useClaimEobs } from '../../hooks/use-remits';
import { apiMessage, DASH, money, numericCellSx } from '../billing-format';
import { CLAIM_STATUS_CODES } from '../remits/remit-entry-schema';
import { REMIT_SOURCE_LABEL } from '../remits/remits-data';
import { cardSx, errorTextSx, mutedTextSx, sectionTitleSx } from './claim-editor-styles';

const usd = (value: string | number) => formatMoney(Number(value), { symbol: true });
/** "CO-45 $15.00, PR-2 $10.00" — group, CARC and amount, as the EOB prints them. */
const adjustmentText = (adjustments: readonly RemitAdjustment[]) =>
  adjustments.map((a) => `${a.group}-${a.code} ${usd(a.amount)}`).join(', ') || DASH;

/**
 * Claims → Show EOB: what the payer sent back for this claim — each remit's part for it, newest first. The payment
 * (payer, check / EFT, paid and received dates, ERA status, ICN), its totals, and every line with its adjustments;
 * View PDF opens just this claim's part of the printable ERA.
 */
export default function ClaimEobDialog({ claimUuid, claimNumber, patientName, onClose }: {
  claimUuid: string;
  claimNumber: string;
  patientName: string;
  onClose: () => void;
}) {
  const { eobs, isLoading, error } = useClaimEobs(claimUuid);
  return (
    <CustomDialog
      title={`EOB — ${claimNumber} · ${patientName}`}
      open
      onClose={onClose}
      width={{ xs: '100%', md: 1100 }}
      actions={<CustomButton variant="outline" onClick={onClose}>Close</CustomButton>}
    >
      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Skeleton variant="rounded" height={88} />
          <Skeleton variant="rounded" height={180} />
        </Box>
      ) : error ? (
        <Typography role="alert" sx={errorTextSx}>{apiMessage(error)}</Typography>
      ) : !eobs.length ? (
        <Typography sx={mutedTextSx}>No EOB has been received for this claim yet. It shows here once the payer&apos;s ERA (or a keyed-in EOB) arrives.</Typography>
      ) : (
        eobs.map((eob, index) => <EobSection key={eob.uuid} eob={eob} claimUuid={claimUuid} latest={index === 0} />)
      )}
    </CustomDialog>
  );
}

function EobSection({ eob, claimUuid, latest }: { eob: ClaimEob; claimUuid: string; latest: boolean }) {
  const [opening, setOpening] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const openPdf = async () => {
    setOpening(true);
    setPdfError(null);
    try {
      await openClaimEobPdf(eob.remit, claimUuid);
    } catch (e) {
      setPdfError(apiMessage(e));
    } finally {
      setOpening(false);
    }
  };

  const facts: [string, string][] = [
    ['Payer', eob.payer_name || DASH],
    ['Check / EFT', eob.check_number || DASH],
    ['Paid Date', formatDate(eob.paid_date)],
    ['Received', eob.received_at ? formatDateTime(eob.received_at) : DASH],
    ['ERA Status', CLAIM_STATUS_CODES.find((code) => code.value === eob.status_code)?.label ?? (eob.status_code || DASH)],
    ['Payer ICN', eob.payer_icn || DASH],
    ['Received By', REMIT_SOURCE_LABEL[eob.source] ?? eob.source],
    ['Posted', eob.posted_at ? formatDateTime(eob.posted_at) : 'Not posted yet'],
  ];
  const tiles: [string, string][] = [
    ['Billed', eob.total_charge],
    ['Paid by Payer', eob.total_paid],
    ['Patient Responsibility', eob.patient_responsibility],
  ];

  type Line = ClaimEob['lines'][number];
  const columns: DataTableColumn<Line>[] = [
    { id: 'n', label: '#', width: 44, render: (_, index) => index + 1 },
    { id: 'code', label: 'CPT Code', width: 130, render: (line) => [line.proc_code, ...((line.modifiers as string[] | null) ?? [])].join(' · ') || DASH },
    { id: 'dos', label: 'Service Date', width: 120, render: (line) => formatDate(line.service_date) },
    { id: 'units', label: 'Units', width: 70, render: (line) => Number(line.units) },
    { id: 'charge', label: 'Billed ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(line.charge) },
    { id: 'allowed', label: 'Allowed ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(line.allowed) },
    { id: 'paid', label: 'Paid ($)', width: 100, align: 'right', cellSx: numericCellSx, render: (line) => money(line.paid) },
    { id: 'adjustments', label: 'Adjustments', width: 260, render: (line) => adjustmentText(line.adjustments) },
  ];

  return (
    <Box component="section" sx={{ ...cardSx, mb: 2 }} aria-label={`EOB from ${eob.payer_name}`}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
        <Typography component="h3" sx={{ ...sectionTitleSx, mb: 0 }}>
          {eob.payer_name || 'Payer'} · {formatDate(eob.paid_date)}{latest ? ' (latest)' : ''}
        </Typography>
        {eob.has_pdf && (
          <CustomButton variant="outline" size="sm" loading={opening} icon={<MaterialSymbol name="description" size={16} />} onClick={() => void openPdf()}>
            View EOB PDF
          </CustomButton>
        )}
      </Box>
      {pdfError && <Typography role="alert" sx={{ ...errorTextSx, mb: 1 }}>{pdfError}</Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: 1.5, mb: 1.5 }}>
        {facts.map(([label, value]) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>{label}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5, mb: 1.5 }}>
        {tiles.map(([label, value]) => (
          <Box key={label}>
            <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>{label}</Typography>
            <Typography sx={{ fontSize: 18, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{usd(value)}</Typography>
          </Box>
        ))}
      </Box>
      <DataTable<Line> ariaLabel="EOB lines" columns={columns} rows={[...eob.lines]} getRowKey={(_, index) => String(index)} minWidth={960} />
      {eob.claim_adjustments.length > 0 && (
        <Typography sx={{ ...mutedTextSx, mt: 1 }}>Claim-level adjustments: {adjustmentText(eob.claim_adjustments)}</Typography>
      )}
      {eob.needs_review && eob.review_reason && (
        <Typography sx={{ ...mutedTextSx, mt: 1 }}>Flagged for review: {eob.review_reason}</Typography>
      )}
    </Box>
  );
}
