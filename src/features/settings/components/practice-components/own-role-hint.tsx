import { Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';

/** Under the Role select when the account being edited is your own. */
export default function OwnRoleHint() {
  return (
    <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
      You cannot change your own role.
    </Typography>
  );
}
