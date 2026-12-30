import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { clockOf, COVERAGE_DAY, type CoverageVisit } from '../data/coverage-run-data';
import { amountOf, benefitsOf, cashOf, money, sharesOf, type CoverageState } from '../hooks/use-coverage-run';

const rowSx = { display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.25, borderTop: `1px solid ${palette.neutral['10']}`, fontSize: 15 } as const;
const textSx = { fontSize: 15, lineHeight: 1.5, color: palette.neutral['70'] } as const;

/**
 * An approved estimate as the patient reads it: in the portal's Billing, and in
 * the staff preview. No agent is mentioned: a person approved it.
 */
export default function PatientEstimate({ visit, state }: { visit: CoverageVisit; state: CoverageState }) {
  const [open, setOpen] = useState(false);
  const benefits = benefitsOf(visit, state);
  if (!benefits || !visit.lines) return null;
  const shares = sharesOf(visit, benefits);
  const message = (state.message[visit.id] ?? '').trim();
  const cash = cashOf(visit);

  return (
    <Box sx={{ display: 'grid', gap: 2, color: palette.text.primary }}>
      <Box>
        <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>Your estimate, {visit.name.split(' ')[0]}</Typography>
        <Typography sx={textSx}>
          {visit.type === 'EGD' ? 'Upper endoscopy' : visit.type} with {visit.provider}
          <br />
          {COVERAGE_DAY.format('dddd, MMMM D')}, {clockOf(visit)}
        </Typography>
      </Box>

      <Box component="section" aria-label="Estimate" sx={{ p: 2, border: `1px solid ${palette.neutral['10']}`, borderRadius: 1.5, backgroundColor: palette.solid.white }}>
        <Typography sx={textSx}>You may owe our practice</Typography>
        <Typography sx={{ mb: 1.5, fontSize: 30, fontWeight: 700, lineHeight: 1.2 }}>{amountOf(visit, state)}</Typography>
        {visit.lines.map((line, i) => (line.plain || shares[i].owes > 0) && (
          <Box key={line.code} sx={rowSx}>
            <span>{line.plain ?? line.name}</span>
            <strong>{money(shares[i].owes)}</strong>
          </Box>
        ))}
        {cash ? (
          <Box sx={rowSx}>
            <span>{cash.name}, not covered by your plan</span>
            <strong>{money(cash.price)}</strong>
          </Box>
        ) : null}
        <CustomButton variant="outline" size="sm" onClick={() => setOpen(!open)}>
          {open ? 'Hide how we worked this out' : 'How we worked this out'}
        </CustomButton>
        {open && visit.screening ? <Typography sx={{ ...textSx, mt: 1.25 }}>This is a preventive screening colonoscopy, so no deductible is charged.</Typography> : null}
        {open ? visit.lines.map((line, i) => {
          const share = shares[i];
          const parts = [
            share.deductible ? `${money(share.deductible)} from your deductible` : '',
            share.coinsurance ? `${money(share.coinsurance)} coinsurance (${benefits.coinsurance}%)` : '',
            share.copay ? `${money(share.copay)} copay` : '',
          ].filter(Boolean);
          const capped = share.owes < share.deductible + share.coinsurance + share.copay;
          return (
            <Typography key={line.code} sx={{ ...textSx, mt: 1.25 }}>
              {line.plain ? `${line.plain}: ` : ''}{parts.join(' + ') || 'your plan pays the full price'}.
              {capped ? ` You are close to or at your yearly maximum, so you pay ${money(share.owes)}.` : ''}
            </Typography>
          );
        }) : null}
      </Box>

      {message ? (
        <Box>
          <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>A note from our office</Typography>
          <Typography sx={{ ...textSx, overflowWrap: 'anywhere' }}>{message}</Typography>
        </Box>
      ) : null}
      {visit.others ? (
        <Box>
          <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>You will also get other bills</Typography>
          <Typography sx={textSx}>{visit.others} Their charges are not in this estimate.</Typography>
        </Box>
      ) : null}
      <Typography sx={textSx}>The full amount is due in one payment. We do not offer payment plans.</Typography>
      <Typography sx={textSx}>This is an estimate, not a bill. The final amount can change after your insurance reviews the visit.</Typography>
    </Box>
  );
}
