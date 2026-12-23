import { IconButton, Tooltip } from '@mui/material';
import { MaterialSymbol, type MaterialSymbolName } from '../../../components/common';
import { palette } from '../../../theme/palette';

/** A row's icon action (edit, delete, end, view, print) — one size and one hover across every table in the encounter. */
export default function RowAction({ label, icon, onClick, danger, disabled }: { label: string; icon: MaterialSymbolName; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  const button = (
    <IconButton size="small" aria-label={label} disabled={disabled} onClick={onClick} sx={{ color: danger ? palette.negative.main : palette.text.secondary, '&:hover': { color: danger ? palette.negative.main : palette.text.primary } }}>
      <MaterialSymbol name={icon} size={18} />
    </IconButton>
  );
  // Disabled, it is greyed by `PermissionGate`, whose tooltip says why — a disabled button fires no hover for this one.
  return disabled ? button : <Tooltip title={label}>{button}</Tooltip>;
}
