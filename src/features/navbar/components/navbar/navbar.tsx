import { useState, type MouseEvent } from 'react';
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  Divider,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { alpha } from '@mui/material/styles';
import { palette } from '../../../../theme/palette';
import { EdgeScroller } from '../../../../components/common/edge-scroller';
import { UserAvatar } from '../../../../components/common/user-avatar/user-avatar';
import { getSettingsPracticeUsersAvatarRetrieveUrl } from '../../../../sdk/settings-practice-users';
import NavbarNotifications from './navbar-notifications';
import NavbarTimeClock from './navbar-time-clock';
import type { NavItem } from '../../nav-items';

/** Bar height in px — pages that size against the viewport subtract this. */
export const NAVBAR_HEIGHT = 50;

/** Served from `public/`, so it's a root-relative URL rather than an import. */
const LOGO_SRC = `${import.meta.env.BASE_URL}gastroemr-logo-reversed.svg`;

/**
 * The bar and the mobile drawer header share the deep brand navy. It is a dark
 * surface, so everything on it is white — and the active pill uses step 40,
 * the one that still reads as lighter against step 90.
 */
const NAV_BG = palette.primary['90'];
const NAV_FG = palette.primary.contrastText;
const NAV_HOVER = alpha(palette.primary.contrastText, 0.12);
const NAV_ACTIVE = palette.primary['40'];
const NAV_BORDER = palette.primary['100'];

interface NavbarProps {
  items: NavItem[];
  /** Current route path, used to highlight the active item. */
  activePath: string;
  userEmail?: string;
  /** The signed-in person's account id and stored picture; initials when there is none. */
  userId?: string;
  avatarUrl?: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

/**
 * Top navigation bar. Purely presentational — the parent supplies the role-based
 * `items`, the active path, and the navigate/logout handlers.
 */
export default function Navbar({
  items,
  activePath,
  userEmail,
  userId,
  avatarUrl,
  onNavigate,
  onLogout,
}: NavbarProps) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [navMenuAnchor, setNavMenuAnchor] = useState<null | HTMLElement>(null);
  const [navMenuItem, setNavMenuItem] = useState<NavItem | null>(null);

  const openMenu = (e: MouseEvent<HTMLElement>) => setMenuAnchor(e.currentTarget);
  const closeMenu = () => setMenuAnchor(null);

  const openNavMenu = (e: MouseEvent<HTMLElement>, item: NavItem) => {
    setNavMenuAnchor(e.currentTarget);
    setNavMenuItem(item);
  };
  const closeNavMenu = () => {
    setNavMenuAnchor(null);
    setNavMenuItem(null);
  };

  const isActive = (path: string) =>
    activePath === path || activePath.startsWith(`${path}/`);


  const navigateTo = (path: string) => {
    onNavigate(path);
    setDrawerOpen(false);
  };

  return (
    <Box
      component="nav"
      sx={{
        // Standard app-bar behavior: pinned to the top while the page scrolls.
        position: 'sticky',
        top: 0,
        zIndex: (theme) => theme.zIndex.appBar,
        height: NAVBAR_HEIGHT,
        // Phones: tighter padding, gaps and logo so the account avatar stays on screen.
        px: { xs: 1.5, sm: 2, md: 3 },
        display: 'flex',
        alignItems: 'center',
        gap: { xs: 1, sm: 2 },
        backgroundColor: NAV_BG,
        color: NAV_FG,
        // The bar is only a shade off the white page body, so it needs a rule
        // to keep the boundary readable.
        borderBottom: `1px solid ${NAV_BORDER}`,
      }}
    >
      {/* Hamburger — collapses the nav into a drawer below lg (too many items
          to fit a horizontal bar on smaller screens). */}
      <IconButton
        size="small"
        aria-label="Open navigation menu"
        onClick={() => setDrawerOpen(true)}
        sx={{ color: NAV_FG, display: { xs: 'inline-flex', lg: 'none' }, flexShrink: 0 }}
      >
        <MenuIcon fontSize="small" />
      </IconButton>

      {/* Brand: the full logo lockup (emblem + wordmark), white variant for the
          dark navy bar. */}
      <Box
        component="img"
        src={LOGO_SRC}
        alt="GastroEMR Gastroenterology Clinic"
        sx={{ height: { xs: 26, sm: 32 }, width: 'auto', display: 'block', flexShrink: 0 }}
      />

      {/* Nav items — horizontal bar on lg+ (with edge chevrons when they
          overflow); hidden below lg (see drawer). */}
      <EdgeScroller
        fadeColor={NAV_BG}
        sx={{ display: { xs: 'none', lg: 'block' }, flex: 1 }}
        // Tighter below xl so every item fits a 1280–1366px bar without the edge chevrons.
        contentSx={{ display: 'flex', alignItems: 'center', gap: { lg: 0.25, xl: 0.75 } }}
      >
        {items.map((item) => {
          const active = isActive(item.path);
          const hasChildren = Boolean(item.children?.length);
          return (
            <Box
              key={item.path}
              component="button"
              type="button"
              onClick={(e) => (hasChildren ? openNavMenu(e, item) : onNavigate(item.path))}
              sx={{
                border: 'none',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.25,
                px: { lg: 1.25, xl: 2 },
                py: 1,
                borderRadius: '6px',
                fontSize: 14,
                fontWeight: 500,
                fontFamily: 'inherit',
                // Active items are a filled blue chip (white label); inactive
                // ones are dark text directly on the light bar.
                color: active ? palette.primary.contrastText : NAV_FG,
                backgroundColor: active ? NAV_ACTIVE : 'transparent',
                opacity: active ? 1 : 0.85,
                transition: 'background-color 0.15s, opacity 0.15s',
                '&:hover': {
                  opacity: 1,
                  backgroundColor: active ? NAV_ACTIVE : NAV_HOVER,
                },
              }}
            >
              {item.label}
              {hasChildren && <KeyboardArrowDownIcon sx={{ fontSize: 18 }} />}
            </Box>
          );
        })}
      </EdgeScroller>

      {/* Dropdown for nav items with children (e.g. Communications). */}
      <Menu
        anchorEl={navMenuAnchor}
        open={Boolean(navMenuAnchor)}
        onClose={closeNavMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        {navMenuItem?.children?.map((child) => (
          <MenuItem
            key={child.path}
            selected={isActive(child.path)}
            onClick={() => {
              onNavigate(child.path);
              closeNavMenu();
            }}
            sx={{ fontSize: 14 }}
          >
            {child.label}
          </MenuItem>
        ))}
      </Menu>

      {/* Spacer that pushes the right actions to the edge below lg (where the
          flex:1 nav bar is hidden). */}
      <Box sx={{ flex: 1, display: { xs: 'block', lg: 'none' } }} />

      {/* Mobile / tablet navigation drawer */}
      <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 264, display: 'flex', flexDirection: 'column', height: '100%' }} role="presentation">
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              px: 2,
              py: 1.5,
              backgroundColor: NAV_BG,
              color: NAV_FG,
              borderBottom: `1px solid ${NAV_BORDER}`,
            }}
          >
            <Box
              component="img"
              src={LOGO_SRC}
              alt="GastroEMR Gastroenterology Clinic"
              sx={{ height: 24, width: 'auto', display: 'block', minWidth: 0 }}
            />
            <IconButton
              size="small"
              aria-label="Close navigation menu"
              onClick={() => setDrawerOpen(false)}
              sx={{ color: NAV_FG, flexShrink: 0 }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
          <List sx={{ flex: 1, overflowY: 'auto', py: 1 }}>
            {items.flatMap((item) => {
              // Dropdown items render as a header + their indented children.
              const rows = item.children?.length ? item.children : [item];
              const header = item.children?.length ? (
                <ListItemText
                  key={`${item.path}-header`}
                  primary={item.label}
                  sx={{ px: 3, pt: 1.5, pb: 0.5 }}
                  slotProps={{
                    primary: {
                      sx: { fontSize: 11, fontWeight: 600, color: palette.text.secondary, textTransform: 'uppercase' },
                    },
                  }}
                />
              ) : null;
              return [
                header,
                ...rows.map((row) => {
                  const active = isActive(row.path);
                  return (
                    <ListItemButton
                      key={row.path}
                      selected={active}
                      onClick={() => navigateTo(row.path)}
                      sx={{
                        mx: 1,
                        pl: item.children?.length ? 3 : 2,
                        borderRadius: '8px',
                        '&.Mui-selected': {
                          backgroundColor: palette.primary['00'],
                          '&:hover': { backgroundColor: palette.primary['00'] },
                        },
                      }}
                    >
                      <ListItemText
                        primary={row.label}
                        slotProps={{
                          primary: {
                            sx: {
                              fontSize: 14,
                              fontWeight: active ? 600 : 500,
                              color: active ? palette.primary.main : palette.text.primary,
                            },
                          },
                        }}
                      />
                    </ListItemButton>
                  );
                }),
              ];
            })}
          </List>
        </Box>
      </Drawer>

      {/* Right-side actions */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
        {/* First of the actions: clocking in is the first thing done on arrival,
            and while a shift runs this is the only thing on the bar that moves. */}
        <NavbarTimeClock />
        {/* <IconButton size="small" sx={{ color: NAV_FG }} aria-label="Search">
          <SearchIcon fontSize="small" />
        </IconButton> */}
        <NavbarNotifications color={NAV_FG} />
        <IconButton size="small" onClick={openMenu} aria-label="Account menu">
          <UserAvatar
            path={userId && avatarUrl ? getSettingsPracticeUsersAvatarRetrieveUrl(userId) : null}
            version={avatarUrl}
            firstName={userEmail}
            size={28}
          />
        </IconButton>
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeMenu}>
          {userEmail && (
            <MenuItem disabled sx={{ opacity: 1, fontSize: 13, color: palette.text.secondary }}>
              {userEmail}
            </MenuItem>
          )}
          {userEmail && <Divider />}
          {/* The signed-in person's own record — provider or staff, whichever
              this account is. Settings → Practice → Users is the same records
              seen administratively; this is the owner's view of their own. */}
          <MenuItem
            onClick={() => {
              closeMenu();
              onNavigate('/profile');
            }}
            sx={{ fontSize: 14, gap: 1 }}
          >
            <PersonOutlineOutlinedIcon fontSize="small" /> My Profile
          </MenuItem>
          <MenuItem
            onClick={() => {
              closeMenu();
              onLogout();
            }}
            sx={{ fontSize: 14, gap: 1 }}
          >
            <LogoutIcon fontSize="small" /> Logout
          </MenuItem>
        </Menu>
      </Box>
    </Box>
  );
}
