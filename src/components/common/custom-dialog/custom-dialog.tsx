import CloseIcon from "@mui/icons-material/Close";
import { Divider, Grid, Typography } from "@mui/material";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import React, { useEffect, useState, type PropsWithChildren } from "react";
import { FooterSlotContext } from "./footer-slot-context";
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';
import { customDialogStyles } from "./widgets/custom-dialog-styles";

interface CustomDialogProps {
  title: React.ReactNode;
  open: boolean;
  /** Called by the X button (and Esc when `closeOnEscape`). */
  onClose: () => void;
  /** Esc closes it too — what the X does. On a form, only where Cancel discards without asking. */
  closeOnEscape?: boolean;
  width?: string | number | Record<string, string | number>;
  height?: string | number | Record<string, string | number>;
  sx?: object;
  overFlow?: string;
  /** The footer buttons: a bar under the scrolling body that never scrolls or moves. */
  actions?: React.ReactNode;
  /** Renders the whole dialog as this form, so a `type="submit"` button in `actions` submits it. */
  formProps?: { onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; id?: string; noValidate?: boolean };
}

/** Esc pressed inside a dropdown or date picker closes that, never the dialog under it. */
const POPUP = '.MuiPopover-root, .MuiPopper-root';
const inPopup = (target: EventTarget | null) => target instanceof Element && !!target.closest(POPUP);

const CustomDialog = (props: PropsWithChildren<CustomDialogProps>) => {
  const {
    onClose,
    open,
    title,
    width,
    height,
    sx = {},
    overFlow,
    closeOnEscape = false,
    actions,
    formProps,
  } = props;
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  // Focus inside any modal: MUI's own `onClose` below decides, and fires only for the topmost one (a
  // confirmation or a menu on top wins). Focus left behind every modal — a row menu that opened this
  // dialog hands focus back to its own button — MUI never hears the key, so this listener does.
  useEffect(() => {
    if (!open || !closeOnEscape) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
      if (!event.target.closest('.MuiModal-root') && !inPopup(event.target)) onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, closeOnEscape, onClose]);
  return (
    /*
     * A backdrop click never closes it: it would throw away whatever the user
     * typed. The X button is the way out — plus Esc where `closeOnEscape` says so.
     */
    <Dialog
      aria-labelledby="customized-dialog-title"
      open={open}
      onClose={closeOnEscape ? (event: React.SyntheticEvent, reason) => reason === 'escapeKeyDown' && !inPopup(event.target) && onClose() : undefined}
      fullWidth
      disableEnforceFocus
      // A dialog that closes on Esc takes focus when it opens, so the keyboard starts inside it.
      disableAutoFocus={!closeOnEscape}
      sx={{
        paper: customDialogStyles.dialog,
        /*
         * Above `CustomDrawer`, which raises itself to `zIndex.drawer + 200`
         * (1400). A dialog opened from inside a drawer — a discard confirmation,
         * say — would otherwise render behind the drawer that opened it, leaving
         * the user with an unreachable prompt blocking the page.
         *
         * 1500 is what the other drawer-aware components in `components/common`
         * already use (custom-select, date-picker-field, time-picker-field), so
         * this keeps one stacking order rather than inventing a second.
         *
         * Spread last, so a caller can still override for a specific dialog.
         */
        zIndex: (theme) => theme.zIndex.drawer + 300,
        ...sx
      }}
      PaperProps={{
        ...(formProps
          ? {
              component: 'form',
              id: formProps.id,
              noValidate: formProps.noValidate,
              // Same island rule as the body below: never submit a form this dialog sits inside.
              onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
                event.stopPropagation();
                formProps.onSubmit(event);
              },
            }
          : null),
        sx: {
          // Title and footer stay put; only the body between them scrolls.
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          maxHeight: "calc(100% - 64px)",
          width: width || "auto",
          height: height || "auto",
          // MUI's own viewport cap (Paper has a 32px margin each side): a fixed
          // `width` still shrinks to fit a phone instead of overflowing it.
          maxWidth: "calc(100% - 64px)",
        },
      }}
    >
      <DialogTitle
        id="customized-dialog-title"
        sx={{ ...customDialogStyles.dialogTitle, flex: 'none' }}
      >
        <Grid
          container
          p={0}
          justifyContent={"space-between"}
          alignContent={"center"}
          wrap="nowrap"
        >
          {/* `minWidth: 0` lets a long title shrink (wrap or clip) instead of
              pushing the close button onto a second line. */}
          <Grid sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6">{title}</Typography>
          </Grid>
          <Grid>
            <IconButton
              aria-label="close"
              onClick={() => onClose()}
              sx={customDialogStyles.closeIcon}
            >
              <CloseIcon />
            </IconButton>
          </Grid>
        </Grid>
      </DialogTitle>
      <Divider orientation="horizontal" sx={{ m: "-10px 0px", position: "relative", zIndex: 2 }} />
      <DialogContent
        // The only scroller: it takes what the title and footer leave, on the app's thin bar.
        sx={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', pb: 2.5, ...thinScrollbarSx, ...(overFlow ? { overflow: overFlow } : null) }}
        /*
         * A dialog is its own island: a form submitted inside it must never
         * also submit a form the dialog happens to be rendered within. The
         * portal only detaches the DOM — React still bubbles the submit
         * through the component tree (dialog → section → page form), which is
         * how "Save support person" once tried to create the whole patient.
         */
        onSubmit={(event: React.FormEvent) => event.stopPropagation()}
      >
        <FooterSlotContext.Provider value={footerSlot}>
          <Grid flex={1}>{props.children}</Grid>
        </FooterSlotContext.Provider>
      </DialogContent>
      {/* `actions`, plus whatever a `DialogFooter` in the body portals in; hidden while empty. */}
      <DialogActions
        ref={setFooterSlot}
        sx={{
          flex: 'none',
          m: 0,
          px: 3,
          py: 1.5,
          flexWrap: 'wrap',
          gap: 1.5,
          borderTop: `1px solid ${palette.neutral['10']}`,
          bgcolor: palette.solid.white,
          '& > :not(style) ~ :not(style)': { ml: 0 }, // gap spaces the buttons, not MUI's margin
          '&:empty': { display: 'none' },
          // Phones: buttons (CustomButton is <div><button/></div>) share the row at equal width, and wrap
          // to the next row once they no longer fit at their natural size. A note (<p>) gets its own row.
          '& > div': { flex: { xs: '1 1 0', sm: '0 0 auto' }, minWidth: { xs: 'max-content', sm: 0 }, display: 'flex' },
          '& button': { width: { xs: '100%', sm: 'auto' } },
          '& > p': { flex: { xs: '1 0 100%', sm: '0 1 auto' } },
        }}
      >
        {actions}
      </DialogActions>
    </Dialog>
  );
};

export default CustomDialog;
