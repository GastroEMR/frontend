import { Box, Typography } from '@mui/material';
import { MaterialSymbol, type MaterialSymbolName } from '../../../components/common';
import { palette } from '../../../theme/palette';

export interface PortalPlaceholderProps {
  icon: MaterialSymbolName;
  title: string;
  /** What the screen will show — in the patient's words, not the schema's. */
  description: string;
  /** What it is waiting on, named honestly. */
  blockedOn: string;
}

/**
 * A section that is routed and navigable but not built.
 *
 * Every portal screen except the Dashboard is one of these today, and the
 * reason is the same for all of them: the EHR has no model behind them yet —
 * no appointment table, no medication row, no form submission, no message
 * thread, no statement. `PATIENT-PORTAL-PLAN.md` §1 audits it.
 *
 * It names what it is waiting on rather than saying "coming soon". A reviewer
 * clicking through the portal should be able to tell the difference between a
 * screen someone forgot and a screen that cannot exist yet, and only one of
 * those is worth raising.
 *
 * Not `SectionPlaceholder` from `components/common`: that one is the EHR's,
 * sized for a full-width navbar page, and this one carries the blocked-on line
 * that is the whole point here.
 */
export default function PortalPlaceholder({
  icon,
  title,
  description,
  blockedOn,
}: PortalPlaceholderProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Typography
        component="h1"
        sx={{
          fontSize: { xs: 20, md: 23 },
          fontWeight: 700,
          letterSpacing: '-0.015em',
          color: palette.text.primary,
        }}
      >
        {title}
      </Typography>

      <Box
        sx={{
          display: 'grid',
          justifyItems: 'center',
          gap: 1,
          textAlign: 'center',
          px: 3,
          py: { xs: 5, md: 8 },
          backgroundColor: palette.solid.white,
          border: `1px dashed ${palette.neutral['20']}`,
          borderRadius: 2,
        }}
      >
        <Box sx={{ color: palette.primary['40'], display: 'flex' }}>
          <MaterialSymbol name={icon} size={40} />
        </Box>
        <Typography sx={{ maxWidth: 460, fontSize: 14, color: palette.text.secondary }}>
          {description}
        </Typography>
        <Typography sx={{ maxWidth: 460, fontSize: 13, color: palette.text.disabled }}>
          Not built yet — waiting on {blockedOn}.
        </Typography>
      </Box>
    </Box>
  );
}
