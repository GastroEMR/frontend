import { Box, Collapse, Switch, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { palette } from '../../../../theme/palette';
import type { PermissionDefinition } from '../../../../sdk/schemas';
import SettingsToneChip from '../settings-tone-chip';
import { isNotifyCode } from '../../constants/practice-constants/permission-catalog';

export interface RolePermissionSectionProps {
  name: string;
  /**
   * Every permission in the section, filtered or not.
   *
   * The master switch and the pill are computed from *this* list, never from
   * `visible` — see the note on the component.
   */
  permissions: PermissionDefinition[];
  /** The rows the search left behind. Equal to `permissions` when not searching. */
  visible: PermissionDefinition[];
  grantedCount: number;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  isGranted: (code: string) => boolean;
  onToggleCode: (code: string) => void;
  onSetSection: (granted: boolean) => void;
  /** The Super Admin role: every switch shown, none of them movable. */
  readOnly?: boolean;
}

/**
 * The pill that says where a section stands at a glance.
 *
 * Three states, not two: "No access" and "Fully enabled" are both settled, and
 * the amber middle is the only one anybody has to come back to — so it carries
 * the numbers, which are what say how much is missing.
 */
function StatePill({ granted, total }: { granted: number; total: number }) {
  if (granted === 0) return <SettingsToneChip label="No access" tone="neutral" />;
  if (granted === total) return <SettingsToneChip label="✔ Fully enabled" tone="positive" />;
  return <SettingsToneChip label={`◐ ${granted}/${total} enabled`} tone="warning" />;
}

/**
 * One section of a module's permissions, as a card.
 *
 * **The master switch and the pill read `permissions`, not `visible`.** That is
 * the whole trap in a searchable permission matrix: with a search applied, a
 * master switch driven by the filtered rows would report "Fully enabled" for a
 * section whose one matching row is on and whose nine hidden rows are off — and
 * flipping it would silently revoke or grant those nine. Search narrows what is
 * *shown*; it never narrows what a control *acts on* or *counts*.
 */
export default function RolePermissionSection({
  name,
  permissions,
  visible,
  grantedCount,
  isExpanded,
  onToggleExpanded,
  isGranted,
  onToggleCode,
  onSetSection,
  readOnly = false,
}: RolePermissionSectionProps) {
  const total = permissions.length;
  const isFullyEnabled = grantedCount === total;
  const isPartial = grantedCount > 0 && grantedCount < total;
  // The Notifications toggle needs at least one other permission of the section on.
  const hasOtherGranted = (code: string) =>
    permissions.some((permission) => permission.code !== code && isGranted(permission.code));

  return (
    <Box
      sx={{
        mb: 1.5,
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
      }}
    >
      {/*
        The whole band toggles, not just the chevron — it is a 48px strip whose
        only meaning is "this section", and a 20px target inside it is a
        needlessly small thing to aim at. A `div` with a role rather than a
        `button`, because it contains a switch: a button inside a button is
        invalid and swallows the inner control's clicks.
      */}
      <Box
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${name}`}
        onClick={onToggleExpanded}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onToggleExpanded();
          }
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          minHeight: 48,
          px: 1.5,
          py: 1,
          cursor: 'pointer',
          backgroundColor: palette.neutral['05'],
          borderBottom: isExpanded ? `1px solid ${palette.divider}` : 'none',
          transition: 'background-color 120ms ease',
          '&:hover': { backgroundColor: palette.neutral['10'] },
          '&:focus-visible': {
            outline: `2px solid ${palette.primary.main}`,
            outlineOffset: '-2px',
          },
        }}
      >
        <ExpandMoreIcon
          sx={{
            fontSize: 20,
            flexShrink: 0,
            color: palette.text.secondary,
            transform: isExpanded ? 'rotate(180deg)' : 'none',
            transition: 'transform 150ms ease',
          }}
        />

        <Typography
          sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary, minWidth: 0, flex: 1 }}
        >
          {name}
        </Typography>

        <StatePill granted={grantedCount} total={total} />

        {/*
          Acts on the whole section, whatever the search is showing.

          A switch has only two states, so a partly-granted section is carried
          by the pill beside it and by an amber track here — reading "off" in
          plain grey while nine of ten rows are on would be a lie the control
          tells about itself.
        */}
        <Switch
          checked={isFullyEnabled}
          // Stopped, or flipping the master would collapse the section it just
          // changed — the click would reach the band behind it.
          onClick={(event) => event.stopPropagation()}
          onChange={() => onSetSection(!isFullyEnabled)}
          disabled={readOnly}
          disableRipple
          inputProps={{
            'aria-label': isFullyEnabled
              ? `Disable all ${total} permissions in ${name}`
              : `Enable all ${total} permissions in ${name}, ${grantedCount} currently enabled`,
          }}
          sx={{
            flexShrink: 0,
            ...(isPartial && {
              '& .MuiSwitch-track': { backgroundColor: palette.warning['50'], opacity: 1 },
            }),
          }}
        />
      </Box>

      <Collapse in={isExpanded} timeout={150}>
        <Box>
          {visible.map((permission, index) => (
            <Box
              key={permission.code}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                px: 2,
                py: 1.25,
                borderTop: index === 0 ? 'none' : `1px solid ${palette.divider}`,
                '&:hover': { backgroundColor: palette.neutral['05'] },
              }}
            >
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4, color: palette.text.primary }}
                >
                  {permission.name}
                </Typography>
                <Typography sx={{ fontSize: 13, lineHeight: 1.5, color: palette.text.secondary }}>
                  {permission.description}
                </Typography>
                {/* The code itself, quietly. It is what the API enforces and
                    what a support conversation ends up quoting. */}
                <Typography
                  sx={{ fontSize: 11, fontFamily: 'monospace', color: palette.text.disabled }}
                >
                  {permission.code}
                </Typography>
              </Box>

              <Switch
                checked={isGranted(permission.code)}
                onChange={() => onToggleCode(permission.code)}
                disabled={readOnly || (isNotifyCode(permission.code) && !hasOtherGranted(permission.code))}
                disableRipple
                // "<Action> — <Section>": out of context a screen reader hears
                // forty switches called "View", "Add", "Edit".
                inputProps={{ 'aria-label': `${permission.name} — ${name}` }}
                sx={{ flexShrink: 0 }}
              />
            </Box>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}
