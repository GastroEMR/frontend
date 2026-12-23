import { useState } from 'react';
import { Badge, Box, Popover, Typography } from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import { CustomButton, CustomCheckbox } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import {
  EMPTY_PROVIDER_FILTER,
  useAvailabilityRows,
  type ProviderFilter,
} from '../../hooks/appointment-hooks/appointment-use-availability-table';

export interface AppointmentFiltersPopoverProps {
  value: ProviderFilter;
  onChange: (next: ProviderFilter) => void;
}

/**
 * The Availability list's Filters button and the panel behind it: one
 * PROVIDER checkbox group, laid out like the Users / Fee Schedule panels.
 *
 * The button carries a count while filters are applied — a panel that closes
 * without a trace is how a user ends up reporting a short list as missing data.
 */
export default function AppointmentFiltersPopover({
  value,
  onChange,
}: AppointmentFiltersPopoverProps) {
  const { rows: providers } = useAvailabilityRows();
  /*
   * The anchor is held in state rather than a ref: `Popover` reads it while this
   * component renders, and a ref read during render is both a stale-value hazard
   * and against the repo's lint. Set from the click that opens the panel.
   */
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const count = value.length;

  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);

  const options = [...providers].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  return (
    <>
      <Box sx={{ display: 'inline-flex', flexShrink: 0 }}>
        <Badge
          badgeContent={count}
          color="primary"
          invisible={count === 0}
          sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}
        >
          <CustomButton
            variant="outline"
            icon={<FilterListIcon sx={{ fontSize: 16 }} />}
            onClick={(event) => setAnchorEl(event.currentTarget)}
            aria-label={count ? `Filters, ${count} applied` : 'Filters'}
          >
            Filters
          </CustomButton>
        </Badge>
      </Box>

      <Popover
        open={anchorEl !== null}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 300,
              // Never wider than the phone it opens on.
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: '10px',
              border: `1px solid ${palette.neutral['10']}`,
              boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.12)',
            },
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 460 }}>
          {/* The list scrolls; the footer does not — with dozens of providers,
              Clear and Done would otherwise be a long way from where you finished. */}
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, py: 1.5 }}>
            <Typography
              sx={{
                mb: 0.75,
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: palette.text.secondary,
              }}
            >
              Provider
            </Typography>

            {options.map((provider) => (
              <Box key={provider.id} sx={{ py: 0.375 }}>
                <CustomCheckbox
                  checked={value.includes(provider.id)}
                  onChange={() => toggle(provider.id)}
                  label={provider.name}
                />
              </Box>
            ))}
          </Box>

          <Box
            sx={{
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              px: 2,
              py: 1.25,
              borderTop: `1px solid ${palette.divider}`,
              backgroundColor: palette.background.default,
            }}
          >
            <CustomButton
              variant="text"
              size="sm"
              disabled={count === 0}
              onClick={() => onChange(EMPTY_PROVIDER_FILTER)}
            >
              Clear
            </CustomButton>
            <CustomButton size="sm" onClick={() => setAnchorEl(null)}>
              Done
            </CustomButton>
          </Box>
        </Box>
      </Popover>
    </>
  );
}
