import { Box, IconButton, Skeleton, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import dayjs from '../../../../lib/dayjs';
import { DATE_FORMAT, TIME_FORMAT } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { WEEKDAYS } from '../../constants/appointment-constants/availability-constants';
import type { BlockDayGroup } from '../../hooks/appointment-hooks/appointment-use-block-days';
import { useAppointmentTypeOptions } from '../../../schedule';
import type { BlockDay } from '../../types';
import { TruncatedText } from '../../../../components/common';
import { FIELD_CAPTION_SX } from './availability-day-slots-styles';
import PermissionGate from '../../../auth/components/permission-gate';

export interface BlockDaysTableProps {
  groups: BlockDayGroup[];
  loading?: boolean;
  /** The row being edited, so the list can mark where the form's values came from. */
  editingId: string | null;
  onEdit: (block: BlockDay) => void;
  onDelete: (block: BlockDay) => void;
}

/** The portal's one date format, so the column and its editor agree. */
const formatDate = (iso: string) => dayjs(iso).format(DATE_FORMAT);

/**
 * Times read in 12-hour form here, though they are entered in 24-hour.
 *
 * The list is scanned, and "11:59 PM" says end-of-day at a glance in a way
 * "23:59" does not; the pickers stay 24-hour because that is unambiguous to type.
 */
const formatTime = (time: string) => dayjs(`2000-01-01T${time}`).format(TIME_FORMAT);

/** The one grid the header and every row share, so the columns line up. */
const COLUMNS = {
  display: 'grid',
  // Below `md` there is no room for six columns of dates and times, so the row
  // stacks and each cell carries the heading its column would have given it —
  // the breakpoint `DAY_GRID` uses for the same data on the sibling tab.
  gridTemplateColumns: {
    xs: '1fr',
    md: 'minmax(140px, 1.8fr) repeat(4, minmax(100px, 1fr)) repeat(3, minmax(120px, 1.2fr)) 88px',
  },
  gap: { xs: 0.5, md: 1.5 },
  alignItems: { xs: 'start', md: 'center' },
};

/**
 * The width below which the columns stop being readable — the floor the table
 * scrolls sideways to keep, from `md` up. Narrower than that the rows stack
 * instead, because a 760px floor there is what forces the page sideways.
 */
const MIN_TABLE_WIDTH = 1140;

/** "Mon, Wed" — or every day, which is what an empty list blocks. */
const describeDays = (days: BlockDay['daysOfWeek']) =>
  days.length === 0
    ? 'Every Day'
    : WEEKDAYS.filter(({ id }) => days.includes(id)).map(({ shortLabel }) => shortLabel).join(', ');

/**
 * Blocked time, grouped by month.
 *
 * Built directly rather than on `DataTable`: the shared table has no concept of
 * a group header spanning every column, and the month bands are the whole point
 * of this list — a block list is read as "what is coming up in December", which
 * a flat run of dates turns into a scan.
 */
export default function BlockDaysTable({
  groups,
  loading,
  editingId,
  onEdit,
  onDelete,
}: BlockDaysTableProps) {
  const { byUuid: typesByUuid } = useAppointmentTypeOptions();
  const describeTypes = (ids: string[]) =>
    ids.length === 0 ? 'All Appointment Types' : ids.map((id) => typesByUuid[id]?.name ?? '—').join(', ');

  if (loading) {
    return (
      <Box sx={{ borderRadius: '10px', border: `1px solid ${palette.neutral['10']}` }}>
        {Array.from({ length: 4 }, (_, i) => (
          <Box key={i} sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${palette.divider}` }}>
            <Skeleton variant="text" sx={{ fontSize: 14 }} />
          </Box>
        ))}
      </Box>
    );
  }

  if (groups.length === 0) {
    return (
      <Box
        sx={{
          py: 5,
          textAlign: 'center',
          fontSize: 14,
          color: palette.text.secondary,
          borderRadius: '10px',
          border: `1px solid ${palette.neutral['10']}`,
        }}
      >
        Nothing blocked out. Add leave, a conference or a closure above.
      </Box>
    );
  }

  return (
    <Box
      sx={{
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflowX: 'auto',
        overflowY: 'hidden',
      }}
    >
      <Box sx={{ minWidth: { xs: 0, md: MIN_TABLE_WIDTH } }}>
        {/* Column headings, on the same grid as the rows. Sticky so they survive
            the scroll through several months. */}
        <Box
          sx={{
            ...COLUMNS,
            display: { xs: 'none', md: 'grid' },
            position: 'sticky',
            top: 0,
            zIndex: 1,
            px: 2,
            py: 1.25,
            backgroundColor: palette.stroke['02'],
            borderBottom: `1px solid ${palette.stroke['03']}`,
          }}
        >
          {['Title', 'Start Date', 'End Date', 'Start Time', 'End Time', 'Location', 'Appointment Type', 'Days'].map((heading) => (
            <Typography
              key={heading}
              sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}
            >
              {heading}
            </Typography>
          ))}
          <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
            Actions
          </Typography>
        </Box>

        {groups.map((group) => (
          <Box key={group.key}>
            <Box
              // A banded heading rather than a repeated column: the month is a
              // property of the run of rows below it, not of each one.
              sx={{
                px: 2,
                py: 1,
                backgroundColor: palette.neutral['05'],
                borderBottom: `1px solid ${palette.divider}`,
              }}
            >
              <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.text.primary }}>
                {group.label}
              </Typography>
            </Box>

            {group.blocks.map((block) => {
              const isEditing = block.id === editingId;

              return (
                <Box
                  key={block.id}
                  sx={{
                    ...COLUMNS,
                    px: 2,
                    py: 1.25,
                    fontSize: 14,
                    color: palette.text.primary,
                    borderBottom: `1px solid ${palette.divider}`,
                    // Marks where the form above got its values, so a
                    // half-finished edit is not mistaken for a new entry.
                    backgroundColor: isEditing ? palette.primary['00'] : 'transparent',
                    '&:hover': {
                      backgroundColor: isEditing ? palette.primary['00'] : palette.neutral['05'],
                    },
                  }}
                >
                  {/* Several of these run long ("ACG Annual Scientific Meeting —
                      Orlando"), so this is the column that clips. */}
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                      Title
                    </Typography>
                    <TruncatedText text={block.title} />
                  </Box>

                  {/* Tabular figures so the dates line up on their separators. */}
                  <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                      Start Date
                    </Typography>
                    {formatDate(block.startDate)}
                  </Box>
                  <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                      End Date
                    </Typography>
                    {formatDate(block.endDate)}
                  </Box>
                  <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                      Start Time
                    </Typography>
                    {formatTime(block.startTime)}
                  </Box>
                  <Box sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>
                      End Time
                    </Typography>
                    {formatTime(block.endTime)}
                  </Box>
                  {([
                    ['Location', block.locationName || 'All Locations'],
                    ['Appointment Type', describeTypes(block.appointmentTypeIds)],
                    ['Days', describeDays(block.daysOfWeek)],
                  ] as const).map(([caption, text]) => (
                    <Box key={caption} sx={{ minWidth: 0 }}>
                      <Typography sx={{ ...FIELD_CAPTION_SX, color: palette.text.secondary }}>{caption}</Typography>
                      <TruncatedText text={text} />
                    </Box>
                  ))}

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <PermissionGate permission="settings.edit_availability">
                      <IconButton
                        onClick={() => onDelete(block)}
                        size="small"
                        aria-label={`Delete ${block.title}`}
                        sx={{ color: palette.negative.main }}
                      >
                        <MaterialSymbol name="delete" size={22} />
                      </IconButton>
                    </PermissionGate>
                    <PermissionGate permission="settings.edit_availability">
                      <IconButton
                        onClick={() => onEdit(block)}
                        size="small"
                        aria-label={`Edit ${block.title}`}
                        sx={{ color: palette.text.secondary }}
                      >
                        <EditOutlinedIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </PermissionGate>
                  </Box>
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
