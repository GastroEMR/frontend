import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import {
  Drawer,
  Grid,
  IconButton,
  Typography,
  useMediaQuery,
  useTheme,
  Box,
  type SxProps,
  type Theme,
} from "@mui/material";
import { drawerHeader, gridHeader } from "./custom-drawer.widgets";
import { palette } from '../../../theme/palette';
import { useState } from "react";
import { FooterSlotContext } from "../custom-dialog/footer-slot-context";

interface DrawerProps {
  open: boolean;
  title?: string;
  drawerWidth?: string | Partial<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string>>;
  onClose?: () => void;
  /** Overrides merged onto the scrolling content area (spacing, scrollbars). */
  contentSx?: SxProps<Theme>;
  /** Close on backdrop click / Escape too, not only the X button. Opt-in so
   *  long-form drawers keep guarding against a stray click losing edits. */
  closeOnBackdropClick?: boolean;
}

const drawerPadding = "24px";

const CustomDrawer = (props: React.PropsWithChildren<DrawerProps>) => {
  const theme = useTheme();
  const { drawerWidth } = props;
  const belowLg = useMediaQuery(theme.breakpoints.down("lg")) && !drawerWidth;
  const below768 = useMediaQuery("(max-width:768px)");
  const below480 = useMediaQuery("(max-width:480px)");
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);

  // Calculate responsive width
  const getDrawerWidth = () => {
    if (props.drawerWidth) return props.drawerWidth;
    if (below480) return '100vw'; // Full width on very small screens
    if (below768) return '90vw';  // 90% width on mobile
    if (belowLg) return '50vw';   // 50% width on tablet
    return '40vw';                // 40% width on desktop
  };

  return (
    <Drawer
      anchor="right"
      open={props.open}
      variant="temporary"
      onClose={props.closeOnBackdropClick ? () => props.onClose?.() : undefined}
      ModalProps={{
        keepMounted: true, // Better open performance on mobile.
        // Avoid "Blocked aria-hidden on focused element" a11y warning when focus is inside drawer content
        disableEnforceFocus: true,
      }}
      slotProps={{
        root: {
          "aria-hidden": false,
        },
      }}
      sx={{
        zIndex: theme.zIndex.drawer + 200,
        '& .MuiDrawer-paper': {
          zIndex: theme.zIndex.drawer + 200,
          position: 'fixed',
          top: 0,
          // `dvh`, not `vh`: on a phone `100vh` is the height with the browser bars hidden, so the paper ran
          // under them and took the fixed footer (Cancel / Save) out of view.
          height: '100dvh',
          // Only the content area scrolls; the paper itself (MUI's default `overflow-y: auto`)
          // would let a swipe carry the title bar off the top along with the page.
          overflow: 'hidden',
          width: getDrawerWidth(),
          maxWidth: '100vw', // Ensure it never exceeds viewport width
          // Phones: a strip of the page stays visible beside the drawer, so the form reads as sitting above it
          // rather than replacing it. Caps the per-drawer `xs: '100vw'` overrides too.
          '@media (max-width: 599.95px)': { maxWidth: 'calc(100vw - 32px)' },
          transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)', // Smooth width transition
          // Mobile-specific improvements
          '@media (max-width: 768px)': {
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.12)', // Enhanced shadow for mobile
          },
          '@media (max-width: 480px)': {
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)', // Even stronger shadow for very small screens
          },
        },
        '& .MuiBackdrop-root': {
          zIndex: theme.zIndex.drawer + 199,
          // Enhanced backdrop for mobile
          '@media (max-width: 768px)': {
            backgroundColor: 'rgba(0, 0, 0, 0.6)', // Darker backdrop on mobile
          },
        }
      }}
    >
      <Grid
        container
        flexDirection={"column"}
        height={"100%"}
        flexWrap={"nowrap"}
      >
        {props.title && (
          <Grid
            container
            sx={{
              ...gridHeader,
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft: below768 ? "15px" : drawerPadding,
              paddingRight: below768 ? "15px" : drawerPadding,
              paddingTop: "10px",
              paddingBottom: "10px",
            }}
          >
            <Grid>
              <Typography
                sx={{
                  ...drawerHeader,
                  fontSize: { xs: '17px !important', sm: '18px !important', md: '20px !important' },
                  lineHeight: '1.3 !important',
                  letterSpacing: '0.0075em',
                  fontWeight: 600,
                  color: palette.text.primary,
                }}
              >
                {props.title}
              </Typography>
            </Grid>
            <Grid>
              <IconButton 
                onClick={props.onClose}
                sx={{
                  padding: "4px",
                  color: palette.text.secondary,
                  "&:hover": {
                    backgroundColor: "rgba(0, 0, 0, 0.04)",
                  },
                }}
              >
                <CloseOutlinedIcon />
              </IconButton>
            </Grid>
          </Grid>
        )}
        <Box
          sx={[
            {
              mt: 2,
              flex: 1,
              width: "100%", // Use full width of the drawer
              paddingX: below768 ? "15px" : drawerPadding,
              overflowX: "hidden",
              overflowY: "auto",
              // A swipe that reaches the end stops here instead of scrolling the page behind.
              overscrollBehavior: "contain",
              // Fills whatever the header leaves, no more: a fixed
              // `calc(100vh - N)` guessed the header's height and, when it
              // guessed short, overflowed the paper and put a second
              // scrollbar beside the content's own.
              minHeight: 0,
              boxSizing: "border-box", // Include padding in width calculation
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', // Smooth transition for content
            },
            ...(props.contentSx ? [props.contentSx as object] : []),
          ]}
        >
          <FooterSlotContext.Provider value={footerSlot}>{props.children}</FooterSlotContext.Provider>
        </Box>
        {/* A `DialogFooter` in the body portals its bar here: under the scroller, never scrolling. Hidden while empty. */}
        <Box
          ref={setFooterSlot}
          sx={{
            flex: "none",
            paddingX: below768 ? "15px" : drawerPadding,
            backgroundColor: palette.solid.white,
            "&:empty": { display: "none" },
          }}
        />
      </Grid>
    </Drawer>
  );
};

export default CustomDrawer;
