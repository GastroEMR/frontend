import { useState } from 'react';
import { Box, GlobalStyles, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { CustomButton, CustomDialog, CustomLabel, CustomSelect } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { quietSx } from '../../referrals/components/referral-fax-agent-styles';
import { CLINIC, OFFICES, PLANS, officeFor } from '../data/screening-data';
import { requestsFrom } from '../hooks/use-screening';

const SIZE = 21;
const inFinder = (x: number, y: number) => (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
const finder = (x: number, y: number) => {
  const [a, b] = [x > 13 ? x - 14 : x, y > 13 ? y - 14 : y];
  return a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5);
};
/** Looks like a code, and is not one: the real code comes with the real web address. */
const CELLS = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
  return inFinder(x, y) ? finder(x, y) : (x * 7 + y * 13 + x * y) % 3 === 0;
});

/** The card a referring office hands out: business card size, one code, the clinic's phone. */
export default function QrCardDialog({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState<string>(OFFICES[0].code);
  const office = officeFor(code);
  const count = requestsFrom(office.name);
  return (
    <CustomDialog
      title="QR card"
      open
      onClose={onClose}
      width="30rem"
      actions={
        <>
          <CustomButton variant="outline" size="md" onClick={onClose}>Close</CustomButton>
          <CustomButton variant="outline" size="md" onClick={() => window.print()}>Print the card</CustomButton>
          <Link to={`/request-visit?o=${code}`}><CustomButton size="md">Open the patient page</CustomButton></Link>
        </>
      }
    >
      {/* Printing puts the card alone on the page, at card size. */}
      <GlobalStyles styles={{ '@media print': { 'body *': { visibility: 'hidden' }, '#qr-card, #qr-card *': { visibility: 'visible' }, '#qr-card': { position: 'fixed', top: 0, left: 0, width: '3.5in', boxShadow: 'none' } } }} />
      <Box sx={{ display: 'grid', gap: 2, p: 2 }}>
        <Box>
          <CustomLabel label="Card for which office" />
          <CustomSelect name="card-office" placeholder="Select" ariaLabel="Card for which office" value={code} items={OFFICES.filter(({ source }) => source === 'QR card').map((row) => ({ value: row.code, label: row.name }))} enableDeselect={false} searchable={false} onChange={(event) => setCode(event.target.value as string)} />
          <Box sx={{ mt: 0.75 }}><Typography sx={quietSx}>
            Address behind this card&apos;s code: /request-visit?o={code}. Requests from {office.name} so far: {count}.{count ? '' : ' None yet: ask the office whether the cards are handed out.'}
          </Typography></Box>
        </Box>
        <Box id="qr-card" sx={{ aspectRatio: '3.5 / 2', display: 'flex', alignItems: 'center', gap: 2, p: 2.5, borderRadius: '10px', border: `1px solid ${palette.neutral['10']}`, boxShadow: '0 2px 8px rgb(0 0 0 / 8%)' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 17, fontWeight: 700, color: palette.text.primary }}>{CLINIC.name}</Typography>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{CLINIC.provider}</Typography>
            <Typography sx={{ mt: 1.5, fontSize: 14, fontWeight: 600, color: palette.primary.main }}>Scan to request a visit</Typography>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>Or call {CLINIC.phone}</Typography>
          </Box>
          <Box component="svg" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Sample code" sx={{ width: 110, flex: 'none', shapeRendering: 'crispEdges' }}>
            {CELLS.map((on, i) => (on ? <rect key={i} x={i % SIZE} y={Math.floor(i / SIZE)} width="1" height="1" fill={palette.text.primary} /> : null))}
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ flex: 'none' }}><TonePill tone="neutral" label="Simulated" /></Box>
          <Typography sx={quietSx}>Sample code, not for scanning. Card size 3.5 by 2 inches.</Typography>
        </Box>
        <Typography sx={quietSx}>
          The web address behind the code never changes once cards are printed. Give cards first to the three to five offices that refer most.
        </Typography>
        <Typography sx={quietSx}>Offices that refer by email get the same page as a link: <Link to="/request-visit?o=northgate">open the referral link page</Link>.</Typography>
        <Typography sx={quietSx}>For the office&apos;s referral coordinator, with the cards: plans we accept are {PLANS.filter((plan) => !/^No|^Not/.test(plan)).join(', ')}. For any other plan, call {CLINIC.phone} first.</Typography>
      </Box>
    </CustomDialog>
  );
}
