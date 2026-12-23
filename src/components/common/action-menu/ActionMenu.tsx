import { useState } from 'react';
import { Box, IconButton, Menu, MenuItem, ListItemIcon, Tooltip, Typography } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { palette } from '../../../theme/palette';

export interface ActionMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  color?: string;
  /** Shown on hover — the place to say WHY an item is disabled. */
  tooltip?: string;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  ariaLabel?: string;
  /** Greys out the kebab trigger so no action can be opened. */
  disabled?: boolean;
}

export function ActionMenu({ items, ariaLabel = 'Actions', disabled = false }: ActionMenuProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleOpen = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    setAnchorEl(e.currentTarget);
  };

  const handleClose = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setAnchorEl(null);
  };

  const handleItemClick = (e: React.MouseEvent, onClick: () => void) => {
    e.stopPropagation();
    setAnchorEl(null);
    onClick();
  };

  return (
    <>
      <IconButton size="small" aria-label={ariaLabel} onClick={handleOpen} disabled={disabled} sx={{ p: 0.20 }}>
        <MoreVertIcon sx={{ fontSize: 16, color: disabled ? 'action.disabled' : 'text.secondary' }} />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => handleClose()}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        slotProps={{
          paper: {
            sx: {
              minWidth: 160,
              boxShadow: palette.shadow.md,
              // A hairline as well as the shadow: over a white table the shadow
              // alone did not separate the panel from the rows behind it.
              border: `1px solid ${palette.stroke['03']}`,
              borderRadius: '8px',
              '& .MuiList-root': { p: 0.5 },
              '& .MuiMenuItem-root': {
                fontSize: '12px',
                py: 0.75,
                px: 1.5,
                minHeight: 'unset',
                borderRadius: '6px',
              },
            },
          },
        }}
      >
        {items.map((item) => {
          const menuItem = (
            <MenuItem
              key={item.label}
              onClick={(e) => handleItemClick(e, item.onClick)}
              disabled={item.disabled}
              sx={{ color: item.color || 'text.primary' }}
            >
              {item.icon && (
                <ListItemIcon sx={{ minWidth: '24px !important', color: item.color || 'text.secondary', '& .MuiSvgIcon-root': { fontSize: 14 } }}>
                  {item.icon}
                </ListItemIcon>
              )}
              <Typography sx={{ fontSize: '14px', lineHeight: 1.4 }}>{item.label}</Typography>
            </MenuItem>
          );
          if (!item.tooltip) return menuItem;
          // A disabled item swallows pointer events, so the tooltip listens on
          // a wrapper rather than on the item itself. The wrapper then takes the
          // click, which React bubbles out of the menu's portal to the table row
          // — whose own click opened the record (KAN-2456) — so it stops here.
          return (
            <Tooltip key={item.label} title={item.tooltip} placement="left">
              <Box component="span" sx={{ display: 'block' }} onClick={(e) => e.stopPropagation()}>
                {menuItem}
              </Box>
            </Tooltip>
          );
        })}
      </Menu>
    </>
  );
}
