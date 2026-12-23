import { Button, CircularProgress, Grid, Typography } from "@mui/material";
import CustomDialog from "../custom-dialog/custom-dialog";
import React from "react";
import { palette } from '../../../theme/palette';

type ConfirmationPopUpProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** The cancel button, when it does something other than closing (X and backdrop still call `onClose`). */
  onCancel?: () => void;
  message: string | React.ReactNode;
  /** Disable the confirm button when true */
  confirmDisabled?: boolean;
  /**
   * The confirmed action is in flight: both buttons lock and the dialog
   * refuses to close, so a second click cannot submit the request twice.
   */
  loading?: boolean;
  /** Optional error/helper message shown under the main message */
  errorMessage?: string | null;
  /**
   * Colours the confirm button as destructive. Use for anything that removes
   * data: the brand green reads as "proceed, this is fine", which is the wrong
   * signal on a delete.
   */
  destructive?: boolean;
  /** Overrides the confirm button's label, e.g. "Delete". */
  confirmLabel?: string;
  /** Dialog heading, e.g. "Delete Note?". */
  title?: string;
  /** Overrides the cancel button's label, e.g. "Keep appointment". */
  cancelLabel?: string;
};

const ConfirmationPopUp = (props: ConfirmationPopUpProps) => {
  const { open, onClose, onConfirm, onCancel, message } = props;
  const { confirmDisabled, errorMessage, destructive = false, confirmLabel, loading = false } = props;
  const { title = 'Confirm', cancelLabel = 'Cancel' } = props;

  // One pair of tokens picked up front, so the button below reads as one style
  // rather than a chain of conditionals.
  const confirmFill = destructive ? palette.negative.main : palette.primary.main;
  const confirmHover = destructive ? palette.negative['50'] : palette.primary.dark;
  return (
    <CustomDialog
      width={{ xs: '90vw', sm: 480 }}
      title={title}
      open={open}
      // Focus moves into the dialog when it opens (and Esc cancels it). Without this the button that opened it
      // kept focus while the page behind went aria-hidden, which Chrome reports as a console error.
      closeOnEscape
      onClose={() => {
        if (!loading) onClose();
      }}
    >
      <Grid container flexDirection={"column"} rowGap={2}>
        <Typography variant="subtitle1">
          {message || "Do you really want to go ahead with this operation?"}
        </Typography>
        {errorMessage ? (
          <Typography variant="body2" sx={{ color: "error.main" }}>
            {errorMessage}
          </Typography>
        ) : null}
        <Grid
          container
          width={"100%"}
          justifyContent={"flex-end"}
          columnGap={1}
        >
          <Button
            variant="contained"
            onClick={() => onConfirm()}
            disabled={!!confirmDisabled || loading}
            startIcon={loading ? <CircularProgress size={16} sx={{ color: palette.solid.white }} /> : undefined}
            sx={{
              backgroundColor: confirmFill,
              color: palette.solid.white,
              border: "none",
              borderRadius: "6px",
              padding: "4px 14px",
              minWidth: "auto",
              textTransform: "none",
              fontWeight: 500,
              fontSize: "16px",
              height: "38px",
              "&:hover": {
                backgroundColor: confirmHover,
              },
              "&:focus-visible": {
                outline: `2px solid ${confirmFill}`,
                outlineOffset: "2px",
              },
              "&:disabled": {
                backgroundColor: palette.neutral["20"],
                color: palette.solid.white,
              },
            }}
          >
            {confirmLabel ?? "Confirm"}
          </Button>
          <Button
            variant="outlined"
            onClick={() => (onCancel ?? onClose)()}
            disabled={loading}
            sx={{
              backgroundColor: palette.solid.white,
              color: palette.neutral["60"],
              border: `1px solid ${palette.neutral["20"]}`,
              borderRadius: "6px",
              padding: "4px 14px",
              minWidth: "auto",
              textTransform: "none",
              fontWeight: 500,
              fontSize: "16px",
              height: "38px",
              "&:hover": {
                backgroundColor: palette.neutral["00"],
                borderColor: palette.neutral["40"],
              },
              "&:focus-visible": {
                outline: `2px solid ${palette.primary.main}`,
                outlineOffset: "2px",
              },
            }}
          >
            {cancelLabel}
          </Button>
        </Grid>
      </Grid>
    </CustomDialog>
  );
};

export default ConfirmationPopUp;
