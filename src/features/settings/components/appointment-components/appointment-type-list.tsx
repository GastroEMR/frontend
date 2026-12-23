import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { palette } from '../../../../theme/palette';
import { thinScrollbarSx } from '../../../../theme/scrollbar';
import type { AppointmentType } from '../../types';
import PermissionGate from '../../../auth/components/permission-gate';

export interface AppointmentTypeListProps {
  types: AppointmentType[];
  loading?: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
}

/**
 * The left pane: every appointment type the practice offers.
 *
 * Scrolls inside itself rather than moving the page, so the editor beside it
 * stays put while the list is browsed — forty-odd types is more than fits, and
 * a page that scrolls as a whole would take the form off screen with it.
 */
export default function AppointmentTypeList({
  types,
  loading,
  selectedId,
  onSelect,
  onCreate,
}: AppointmentTypeListProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        height: '100%',
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 2,
          py: 1.5,
          flexShrink: 0,
          borderBottom: `1px solid ${palette.divider}`,
        }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
          Appointment Types
        </Typography>

        {/* Creating a type is `settings.manage_appointment_types`, like the editor's Save (KAN-2456). */}
        <PermissionGate permission="settings.manage_appointment_types">
          <ButtonBase
            onClick={onCreate}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              px: 0.75,
              py: 0.25,
              borderRadius: '6px',
              fontSize: 13,
              fontWeight: 500,
              color: palette.primary.main,
              '&:hover': { backgroundColor: palette.primary['00'] },
              '&.Mui-focusVisible': {
                outline: `2px solid ${palette.primary.main}`,
                outlineOffset: '-2px',
              },
            }}
          >
            <AddIcon sx={{ fontSize: 16 }} />
            New
          </ButtonBase>
        </PermissionGate>
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          // Rows are never wider than the pane, so a horizontal bar here would
          // only ever be a rounding artefact.
          overflowX: 'hidden',
          py: 0.5,
          ...thinScrollbarSx,
        }}
      >
        {loading && Array.from({ length: 8 }, (_, i) => (
          <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, py: 1 }}>
            <Skeleton variant="rounded" width={12} height={12} />
            <Skeleton variant="text" width="70%" sx={{ fontSize: 14 }} />
          </Box>
        ))}
        {types.map((type) => {
          const isSelected = type.id === selectedId;

          return (
            <ButtonBase
              key={type.id}
              onClick={() => onSelect(type.id)}
              aria-current={isSelected}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                width: '100%',
                justifyContent: 'flex-start',
                textAlign: 'left',
                px: 2,
                py: 1,
                fontSize: 14,
                lineHeight: 1.4,
                color: isSelected ? palette.primary['80'] : palette.text.primary,
                fontWeight: isSelected ? 600 : 400,
                backgroundColor: isSelected ? palette.primary['00'] : 'transparent',
                '&:hover': {
                  backgroundColor: isSelected ? palette.primary['00'] : palette.neutral['05'],
                },
                '&.Mui-focusVisible': {
                  outline: `2px solid ${palette.primary.main}`,
                  outlineOffset: '-2px',
                },
              }}
            >
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  flexShrink: 0,
                  borderRadius: '3px',
                  backgroundColor: type.color,
                  boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.08)',
                }}
              />
              {/* Wraps rather than clipping: several of these titles are long,
                  and the half that gets cut ("Colonoscopy — ...") is the half
                  that tells them apart. */}
              <Box component="span" sx={{ minWidth: 0 }}>
                {type.title || 'Untitled appointment type'}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
