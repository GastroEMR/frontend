import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { palette } from '../../../../theme/palette';
import { CustomButton } from '../../../../components/common';
import { useAppointmentDaySlots } from '../../hooks/appointment-hooks/appointment-use-day-slots';
import AvailabilityDateOverrides from './availability-date-overrides';
import AvailabilityDateRangeCard from './availability-date-range-card';
import PermissionGate from '../../../auth/components/permission-gate';

/**
 * The Day Slots tab: every stretch of the calendar this provider works, and the
 * weekly pattern for each.
 *
 * Every range opens collapsed, so the screen begins as a short list of periods
 * rather than a wall of time fields — open the one you came to change.
 *
 * Edits are held locally: a sticky "Unsaved changes" bar with Discard / Save
 * appears once anything differs from the server, and nothing is sent until Save
 * is clicked — the same contract as the Block Days tab.
 */
export default function AvailabilityDaySlotsTab({ providerId }: { providerId: string }) {
  const {
    ranges,
    overrides,
    conflicts,
    showErrors,
    lastAddedRangeId,
    isLoading,
    isDirty,
    isSaving,
    snackbar,
    handleSave,
    handleDiscard,
    handleAddRange,
    handleDeleteRange,
    handleRangeDatesChange,
    handleToggleDay,
    handleAddSlot,
    handleDeleteSlot,
    handleSlotChange,
    handleCopyDay,
    handleAddOverride,
    handleDeleteOverride,
    handleOverrideDateChange,
    handleAddOverrideSlot,
    handleDeleteOverrideSlot,
    handleOverrideSlotChange,
  } = useAppointmentDaySlots(providerId);

  return (
    <Box
      sx={{
        height: '100%',
        minHeight: 0,
        overflowY: 'auto',
        // Rows never exceed the container, so a horizontal bar here would only
        // ever be a rounding artefact.
        overflowX: 'hidden',
        // Room for the cards' hover border and the add button's focus ring,
        // which would otherwise be clipped by the scroll container's edge.
        px: 0.25,
        pb: 0.5,
      }}
    >
      {isLoading &&
        ranges.length === 0 &&
        [0, 1].map((index) => (
          <Skeleton key={index} variant="rounded" height={120} sx={{ mb: 2, borderRadius: '10px' }} />
        ))}

      {ranges.map((range) => (
        <AvailabilityDateRangeCard
          key={range.id}
          range={range}
          conflict={conflicts.get(range.id)}
          showErrors={showErrors}
          isNew={range.id === lastAddedRangeId}
          onDatesChange={(startDate, endDate) =>
            handleRangeDatesChange(range.id, startDate, endDate)
          }
          onDelete={() => handleDeleteRange(range.id)}
          onToggleDay={(day, enabled) => handleToggleDay(range.id, day, enabled)}
          onSlotChange={(day, slotId, patch) => handleSlotChange(range.id, day, slotId, patch)}
          onAddSlot={(day) => handleAddSlot(range.id, day)}
          onDeleteSlot={(day, slotId) => handleDeleteSlot(range.id, day, slotId)}
          onCopyDay={(day) => handleCopyDay(range.id, day)}
        />
      ))}

      {ranges.length === 0 && !isLoading && (
        <Typography
          sx={{ py: 4, textAlign: 'center', fontSize: 14, color: palette.text.secondary }}
        >
          No availability set. Add a date range to say when this provider works.
        </Typography>
      )}

      {/*
        A dashed full-width target rather than a small outline button: it is the
        one way to extend this list, and the dashed edge reads as "a card goes
        here" — which is exactly what pressing it produces.
      */}
      <ButtonBase
        onClick={handleAddRange}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.75,
          width: '100%',
          py: 1.75,
          borderRadius: '12px',
          border: `1px dashed ${palette.neutral['20']}`,
          fontSize: 14,
          fontWeight: 500,
          color: palette.primary.main,
          transition: 'background-color 120ms ease, border-color 120ms ease',
          '&:hover': {
            backgroundColor: palette.primary['00'],
            borderColor: palette.primary['40'],
          },
          '&.Mui-focusVisible': {
            outline: `2px solid ${palette.primary.main}`,
            outlineOffset: '-2px',
          },
        }}
      >
        <AddIcon sx={{ fontSize: 18 }} />
        Add Date Range
      </ButtonBase>

      {isLoading ? (
        <Skeleton variant="rounded" height={120} sx={{ mt: 3, borderRadius: '10px' }} />
      ) : (
        <AvailabilityDateOverrides
          overrides={overrides}
          ranges={ranges}
          showErrors={showErrors}
          onAdd={handleAddOverride}
          onDelete={handleDeleteOverride}
          onDateChange={handleOverrideDateChange}
          onSlotChange={handleOverrideSlotChange}
          onAddSlot={handleAddOverrideSlot}
          onDeleteSlot={handleDeleteOverrideSlot}
        />
      )}

      {isDirty && (
        <Box
          sx={{
            position: 'sticky',
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            mt: 1.5,
            px: 2,
            py: 1.25,
            borderRadius: '8px',
            backgroundColor: palette.primary['00'],
            border: `1px solid ${palette.primary['20']}`,
          }}
        >
          <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.primary['90'] }}>
            Unsaved changes
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <CustomButton variant="outline" size="sm" disabled={isSaving} onClick={handleDiscard}>
              Discard
            </CustomButton>
            <PermissionGate permission="settings.edit_availability">
              <CustomButton size="sm" loading={isSaving} onClick={handleSave}>
                Save
              </CustomButton>
            </PermissionGate>
          </Box>
        </Box>
      )}

      {snackbar}
    </Box>
  );
}
