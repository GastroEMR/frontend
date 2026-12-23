import { Box } from '@mui/material';
import { NavLink } from 'react-router-dom';
import { palette } from '../../../../theme/palette';

/**
 * Profile · Insurance · Cards — the things a patient keeps about themselves
 * rather than about a visit.
 *
 * THEY ARE LINKS, not buttons that swap a panel. Each tab is an address, so
 * Back works between them and a bookmark lands on the tab it was made on. The
 * sidebar still lights Profile for all three: it keys on the first path
 * segment (`/patient/profile/...`), which is why the tabs nest under it.
 *
 * A plain row of links, not `role="tablist"`: the ARIA tab pattern describes
 * panels swapped by script and promises arrow-key movement between them. These
 * are ordinary links to ordinary routes, and `aria-current` already says which
 * one you are on.
 */
const PROFILE_TABS = [
  { label: 'Profile Details', to: '/patient/profile', end: true },
  { label: 'Insurance Details', to: '/patient/profile/insurance', end: false },
  { label: 'Card Details', to: '/patient/profile/cards', end: false },
];

export default function ProfileTabs() {
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: 1.5,
        overflow: 'hidden',
        backgroundColor: palette.solid.white,
        width: 'fit-content',
      }}
    >
      {PROFILE_TABS.map((tab) => (
        <Box
          key={tab.to}
          component={NavLink}
          to={tab.to}
          // `end` on the first tab only: without it, `/patient/profile` is a
          // prefix of the other two and Profile Details would stay lit on all
          // three.
          end={tab.end}
          sx={{
            px: 2,
            py: 1.25,
            fontSize: 14,
            fontWeight: 500,
            textDecoration: 'none',
            color: palette.text.secondary,
            borderRight: `1px solid ${palette.neutral['10']}`,
            '&:last-of-type': { borderRight: 'none' },
            '&.active': {
              backgroundColor: palette.primary['00'],
              color: palette.primary['80'],
              fontWeight: 600,
            },
          }}
        >
          {tab.label}
        </Box>
      ))}
    </Box>
  );
}
