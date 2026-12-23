import { forwardRef } from 'react';
import { Box, Typography } from '@mui/material';
import { printTableSx } from '../../../../components/common';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { GEstimate } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { PracticePrintHeader, type PrintConfiguration } from '../../../settings';
import { SHOW_ALLOWED_AMOUNTS, SHOW_ELIGIBILITY_AMOUNTS } from '../../constants/g-estimator';
import { showModifiers } from './g-estimator-schema';

const INK = palette.text.primary;
const DASH = '—';
const usd = (value: string | number | null | undefined) => formatMoney(Number(value ?? 0), { symbol: true });

const tableSx = {
  ...printTableSx,
  color: INK,
  width: '100%',
  '& th, & td': { border: `1px solid ${palette.neutral['20']}`, padding: '4px 6px', fontSize: 10, textAlign: 'left' },
  '& th': { fontWeight: 600, backgroundColor: palette.secondary['10'] },
  '& .num': { textAlign: 'right' },
};

const row = { display: 'flex', justifyContent: 'flex-end', gap: 2, fontSize: 11 } as const;

interface Props {
  estimate: GEstimate;
  config: PrintConfiguration | null;
  logoSrc: string | null;
  /** The paper's width in inches, so what is captured is what prints. */
  widthIn: number;
  marginIn: number;
}

/** Step 3: the patient's estimate, as it prints. Black on white — it is handed to the patient. */
const GEstimatorSheet = forwardRef<HTMLDivElement, Props>(function GEstimatorSheet(
  { estimate, config, logoSrc, widthIn, marginIn },
  ref,
) {
  const policy = estimate.insurance;
  const provider = estimate.main_provider_detail;
  const { totals } = estimate;
  const deduct = Number(totals.deductible_applied);
  return (
    <Box sx={{ width: `${widthIn}in`, mx: 'auto', backgroundColor: palette.solid.white, color: INK }}>
      <Box ref={ref} sx={{ px: `${marginIn}in`, py: 2, backgroundColor: palette.solid.white }}>
        <PracticePrintHeader config={config} logoSrc={logoSrc} />
        <Typography sx={{ textAlign: 'center', fontSize: 16, fontWeight: 700, color: INK, mb: 2 }}>gEstimator</Typography>

        {/* Wrapped, not cut: a long payer name must still print in full. */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 2, fontSize: 11, mb: 2, overflowWrap: 'anywhere' }}>
          <Box>
            <div>Name: {estimate.patient.name}</div>
            <div>Birthdate: {formatDate(estimate.patient.dob) || DASH}</div>
            <div>Scheduled DOS: {formatDate(estimate.scheduled_dos) || DASH}</div>
          </Box>
          <Box>
            <div>Insurance: {policy?.payer_name || DASH}</div>
            <div>Subscriber ID: {policy?.member_id || DASH}</div>
            <div>Provider: {provider?.name ?? DASH}</div>
            <div>NPI: {provider?.npi || DASH}</div>
          </Box>
        </Box>

        <Typography sx={{ fontSize: 12, fontWeight: 700, mb: 0.5 }}>Insurance Estimation</Typography>
        <Box component="table" sx={tableSx}>
          <thead>
            <tr>
              <th>#</th><th>Procedure</th><th>Modifier</th><th>Description</th>
              <th className="num">Billed</th>{SHOW_ALLOWED_AMOUNTS && <th className="num">Allowed</th>}
            </tr>
          </thead>
          <tbody>
            {(estimate.procedures ?? []).map((line, i) => (
              <tr key={`${line.procedure}-${i}`}>
                <td>{line.units}</td>
                <td>{line.code}</td>
                <td>{showModifiers(line.modifier)}</td>
                <td>{line.description}</td>
                <td className="num">{usd(Number(line.billed_per_unit ?? 0) * (line.units ?? 1))}</td>
                {SHOW_ALLOWED_AMOUNTS && (
                  <td className="num">{usd(Number(line.allowed_per_unit ?? 0) * (line.units ?? 1) * Number(line.percent_of_allowed ?? 100) / 100)}</td>
                )}
              </tr>
            ))}
            <tr>
              <td colSpan={4} className="num"><strong>Totals</strong></td>
              <td className="num"><strong>{usd(totals.total_billed)}</strong></td>
              {SHOW_ALLOWED_AMOUNTS && <td className="num"><strong>{usd(totals.total_allowed)}</strong></td>}
            </tr>
          </tbody>
        </Box>

        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {SHOW_ALLOWED_AMOUNTS && <Box sx={row}><span>Estimated Allowed:</span><span>{usd(totals.total_allowed)}</span></Box>}
          {SHOW_ELIGIBILITY_AMOUNTS && (
            <>
              <Box sx={row}><span>Deductible:</span><span>{usd(totals.deductible_applied)}</span></Box>
              <Box sx={row}><span>Copay:</span><span>{usd(totals.copay_applied)}</span></Box>
              <Box sx={row}>
                <span>Coinsurance{estimate.coinsurance_percent ? ` (${Number(estimate.coinsurance_percent)}%)` : ''}:</span>
                <span>{usd(totals.coinsurance_applied)}</span>
              </Box>
            </>
          )}
          {SHOW_ALLOWED_AMOUNTS && (
            <Box sx={row}>
              <span>Estimated Insurance Payment:</span><span>{Number(totals.insurance_payment) > 0 ? '-' : ''}{usd(totals.insurance_payment)}</span>
            </Box>
          )}
          {SHOW_ELIGIBILITY_AMOUNTS && (
            <Box sx={{ ...row, fontSize: 9 }}>
              {usd(totals.total_allowed)} Allowed - {usd(deduct)} Deductible
            </Box>
          )}
          {SHOW_ELIGIBILITY_AMOUNTS && (
            <Box sx={{ ...row, fontSize: 13, fontWeight: 700, borderTop: `1px solid ${INK}`, pt: 0.5 }}>
              <span>TOTAL ESTIMATED PATIENT DUE:</span><span>{usd(totals.patient_due)}</span>
            </Box>
          )}
        </Box>

        {estimate.patient_note && (
          <Typography sx={{ fontSize: 11, mt: 2 }}>Note: {estimate.patient_note}</Typography>
        )}

        <Typography sx={{ fontSize: 9, fontStyle: 'italic', mt: 2 }}>
          This estimate is based on the eligibility benefits on file and the amounts selected by staff before a claim has
          been filed. Patient responsibility may change due to current benefits, actual insurance allowed amounts, and
          submitted diagnoses/procedures. The estimate does not consider any supplemental insurance policies the patient
          may be covered under. If an overpayment occurs, you will receive a refund; if an underpayment occurs, you will
          be billed for the balance.
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 4, fontSize: 10, width: 260 }}>
          <Box sx={{ borderTop: `1px solid ${INK}`, pt: 0.5 }}>Patient/Guarantor Name</Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', borderTop: `1px solid ${INK}`, pt: 0.5 }}>
            <span>Signature</span><span>Date</span>
          </Box>
        </Box>
        <Typography sx={{ fontSize: 8, fontStyle: 'italic', mt: 2 }}>
          CPT codes and descriptions copyright American Medical Association. All rights reserved. CPT is a registered
          trademark of the American Medical Association.
        </Typography>
      </Box>
    </Box>
  );
});

export default GEstimatorSheet;
