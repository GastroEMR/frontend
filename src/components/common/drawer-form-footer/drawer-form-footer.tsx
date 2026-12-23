import { useContext } from 'react';
import { Box, Typography } from '@mui/material';
import CustomButton from '../custom-buttons/custom-buttons';
import DialogFooter from '../custom-dialog/dialog-footer';
import { FooterSlotContext } from '../custom-dialog/footer-slot-context';
import { palette } from '../../../theme/palette';

export interface DrawerFormFooterProps {
  /** The server's rejection, shown beside the buttons. Null when there is none. */
  error: string | null;
  /** True while the save is in flight — disables Cancel, spins Save. */
  isSaving: boolean;
  /** What the submit button says: "Add User", "Save changes", "Save & invite". */
  saveLabel: string;
  onCancel: () => void;
  /** Greys out Save — used where an untouched form has nothing to send. */
  saveDisabled?: boolean;
  /** A second, outlined action between Cancel and Save — "Save as draft". Not a submit: it skips the form's validation. */
  secondaryAction?: { label: string; onClick: () => void };
  /**
   * Pins the bar to the bottom of the scroll area — only outside a CustomDrawer / CustomDialog,
   * whose fixed footer bar it always moves into.
   */
  sticky?: boolean;
}

/**
 * The fixed foot of a form drawer: the save rejection, Cancel and Save.
 *
 * Shared because the provider and user drawers had it character-for-character
 * twice, down to the border and the alert's palette tokens — the kind of block
 * that drifts the moment one of them is restyled.
 *
 * The error sits *beside* the buttons rather than at the top of the form: these
 * forms are long, and a rejection has to be visible from where Save was pressed.
 */
export default function DrawerFormFooter({
  error,
  isSaving,
  saveLabel,
  onCancel,
  saveDisabled = false,
  secondaryAction,
  sticky = false,
}: DrawerFormFooterProps) {
  const inSlot = Boolean(useContext(FooterSlotContext));
  return (
    <DialogFooter>
      {(formId) => (
    <Box
      sx={{
        flexShrink: 0,
        ...(sticky && !inSlot ? { position: 'sticky', bottom: 0, mt: 3 } : null),
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        gap: 1.5,
        pt: 2,
        pb: 2,
        backgroundColor: palette.background.default,
        borderTop: `1px solid ${palette.divider}`,
        // The same arrangement at every width: the buttons (CustomButton is <div><button/></div>) group on the
        // right at their natural size, wrapping to a second row only if they truly do not fit. The error (<p>)
        // keeps its own row on a phone.
        '& > div': { flex: '0 0 auto', display: 'flex' },
      }}
    >
      {error && (
        <Typography
          role="alert"
          sx={{
            flex: 1,
            // Its own row on a phone; the buttons cannot also fit beside it.
            minWidth: { xs: '100%', sm: 180 },
            px: 1.5,
            py: 1,
            fontSize: 13,
            lineHeight: 1.5,
            borderRadius: '8px',
            color: palette.negative.main,
            backgroundColor: palette.negative['01'],
            border: `1px solid ${palette.negative['05']}`,
          }}
        >
          {error}
        </Typography>
      )}
      <CustomButton variant="outline" onClick={onCancel} disabled={isSaving}>
        Cancel
      </CustomButton>
      {secondaryAction && (
        <CustomButton variant="outline" onClick={secondaryAction.onClick} disabled={isSaving}>
          {secondaryAction.label}
        </CustomButton>
      )}
      <CustomButton type="submit" form={formId} loading={isSaving} disabled={saveDisabled}>
        {saveLabel}
      </CustomButton>
    </Box>
      )}
    </DialogFooter>
  );
}
