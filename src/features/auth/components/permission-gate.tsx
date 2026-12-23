import { cloneElement, type ReactElement } from 'react';
import { Box, Tooltip } from '@mui/material';
import type { PermissionRequirement } from '../../navbar/nav-items';
import { ACCESS_DENIED_TOOLTIP, useCan } from '../hooks/use-permissions';

interface PermissionGateProps {
  /** The code(s) the action needs — any one of them. */
  permission: PermissionRequirement;
  /** The button. It must accept `disabled`, as `CustomButton` does. */
  children: ReactElement<{ disabled?: boolean; fullWidth?: boolean }>;
}

/**
 * An action button the role may not use: still shown, but disabled, with
 * "Access denied" on hover. Navigation to a section the role lacks is hidden
 * instead (`AppLayout`); an action is shown so the user knows it exists.
 *
 * The tooltip listens on a wrapper, because a disabled button fires no pointer
 * events. The API refuses the action either way — this is only what shows.
 *
 * `disabled` only reaches a button passed directly; the `inert` span shuts
 * clicks and focus whatever the child is — a Tooltip-wrapped button once
 * stayed live this way (KAN-2084).
 */
export default function PermissionGate({ permission, children }: PermissionGateProps) {
  if (useCan(permission)) return children;
  const display = children.props.fullWidth ? { display: 'flex', width: '100%' } : { display: 'inline-flex' };
  return (
    <Tooltip title={ACCESS_DENIED_TOOLTIP}>
      {/* The inert button lets the click land here; it stops, or a clickable row behind it opened (KAN-2456). */}
      <Box component="span" sx={display} onClick={(e) => e.stopPropagation()}>
        <Box component="span" inert sx={display}>
          {cloneElement(children, { disabled: true })}
        </Box>
      </Box>
    </Tooltip>
  );
}
