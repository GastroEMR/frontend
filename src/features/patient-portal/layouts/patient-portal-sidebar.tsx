import { Badge, Box } from '@mui/material';
import { NavLink, useLocation } from 'react-router-dom';
import { MaterialSymbol } from '../../../components/common';
import { useUnreadMessagesTotal } from '../messages';
import { PORTAL_NAV } from './patient-portal-nav';
import { navCountSx, navItemSx, navLabelSx, scrimSx, sidebarSx } from './patient-portal-layout-styles';

interface PatientPortalSidebarProps {
  /** Only meaningful below `sm`, where the column is an overlay drawer. */
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The portal's section list, built from `PORTAL_NAV`.
 *
 * Rows are real links, not buttons: middle-click opens a section in a tab, and
 * the browser's own back button works between them.
 *
 * `NavLink`'s `isActive` is not used for the highlight. It matches on prefix
 * unless told otherwise, and every one of these paths is a prefix of nothing
 * else — but a future `/patient/billing/statements` would light Billing *and*
 * whatever else shared its stem. Matching the section id off the first path
 * segment says what is meant: the row for the section you are in.
 */
export default function PatientPortalSidebar({ isOpen, onClose }: PatientPortalSidebarProps) {
  const { pathname } = useLocation();
  // '/patient/billing/statements' -> 'billing'
  const section = pathname.split('/')[2] ?? '';
  const unreadMessages = useUnreadMessagesTotal();

  return (
    <>
      {isOpen && <Box sx={scrimSx} onClick={onClose} aria-hidden />}

      <Box component="nav" aria-label="Portal sections" sx={sidebarSx(isOpen)}>
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
          {PORTAL_NAV.map((item) => {
            const isActive = item.id === section;
            const count = item.id === 'messages' ? unreadMessages : 0;
            return (
              <Box component="li" key={item.id}>
                <Box
                  component={NavLink}
                  to={item.path}
                  // Tapping a row on a phone should also dismiss the drawer it
                  // was tapped in — otherwise the new screen opens behind it.
                  onClick={onClose}
                  aria-current={isActive ? 'page' : undefined}
                  // For the pointer on the collapsed rail, where the label is
                  // hidden. Harmless at full width — the text is right there.
                  title={item.label}
                  aria-label={count ? `${item.label}, ${count} unread` : undefined}
                  sx={navItemSx(isActive)}
                >
                  {/* On the icon, not after the label: the rail (sm–lg) hides the label. */}
                  <Badge badgeContent={count} max={99} sx={navCountSx}>
                    <MaterialSymbol name={item.icon} size={20} />
                  </Badge>
                  <Box component="span" sx={navLabelSx}>
                    {item.label}
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </>
  );
}
