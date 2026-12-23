import { useEffect, useState, type MouseEvent } from 'react';
import { Box, ButtonBase, IconButton, Popover, Skeleton, Typography } from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CloseIcon from '@mui/icons-material/Close';
import FreeBreakfastOutlinedIcon from '@mui/icons-material/FreeBreakfastOutlined';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useNavigate } from 'react-router-dom';
import dayjs from '../../../../lib/dayjs';
import { CustomTextArea } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { DATE_FORMAT, TIME_FORMAT } from '../../../../lib/formatters';
import { useTimeClock } from '../../hooks/use-time-clock';
import { breakMs, duration, runningBreakMs, workedMs } from './time-clock-math';

const clock = (date: Date) => dayjs(date).format(TIME_FORMAT);

/* State is carried by the dot AND the label text, never by colour alone. A
   running shift is the one state worth colouring the whole chip for — it is
   the one with a consequence if you forget about it. */
const STATUS_META = {
  out: {
    label: 'Clocked Out',
    dot: palette.neutral['30'],
    fill: palette.background.default,
    border: palette.neutral['10'],
    text: palette.text.secondary,
  },
  in: {
    label: 'Clocked In',
    dot: palette.primary.main,
    fill: palette.primary['00'],
    border: palette.primary['30'],
    text: palette.primary['80'],
  },
  'on-break': {
    label: 'On Break',
    dot: palette.warning['50'],
    fill: palette.warning['05'],
    border: palette.warning['02'],
    text: palette.warning['70'],
  },
} as const;

const actionButton = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1,
  width: '100%',
  py: 1.125,
  borderRadius: '8px',
  fontSize: 14,
  fontWeight: 500,
  '&.Mui-disabled': { opacity: 0.45 },
} as const;

/**
 * The staff time clock, in the navbar.
 *
 * In the bar rather than on a page because clocking in is the first thing done
 * on arrival and the last on leaving — a screen you have to navigate to is a
 * screen people forget.
 *
 * A break is a span inside the shift rather than a clock-out and a second
 * clock-in: worked time is the shift minus its breaks, and splitting one shift
 * into two would lose that distinction on the timesheet.
 */
export default function NavbarTimeClock() {
  const navigate = useNavigate();
  const tc = useTimeClock();
  const { openShift, openBreak, status } = tc;

  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  // Edits the running shift's notes; with nothing running it collects the
  // note for the shift about to start.
  const [notes, setNotes] = useState('');
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Reset the box when the shift it belongs to changes (clock in, clock out).
  if ((openShift?.uuid ?? null) !== notesFor) {
    setNotesFor(openShift?.uuid ?? null);
    setNotes(openShift?.notes ?? '');
  }

  // One ticker for the whole panel: the wall clock, the running shift and the
  // day's total are all the same second.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const meta = STATUS_META[status];
  const totalWorked = tc.shifts.reduce((total, shift) => total + workedMs(shift, now), 0);

  const triggerLabel = !openShift
    ? 'Clock in'
    : openBreak
      ? `Break ${duration(runningBreakMs(openShift, now))}`
      : duration(workedMs(openShift, now));

  /* Shift notes belong to the running entry, so they persist across a
     navigation the same way the clock does — saved when the field is left. */
  const commitNotes = () => {
    if (openShift && notes.trim() !== openShift.notes) tc.saveNotes(openShift.uuid, notes.trim());
  };

  return (
    <>
      {/* The trigger doubles as the display: while a shift runs it shows what
          has been worked, so "am I still clocked in?" needs no click. */}
      <ButtonBase
        onClick={(event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget)}
        aria-label={
          tc.isLoading
            ? 'Time clock'
            : `Time clock, ${meta.label}${status === 'out' ? '' : `, ${triggerLabel}`}`
        }
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          height: 32,
          px: 1.5,
          borderRadius: '999px',
          fontSize: 13,
          fontWeight: 500,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          color: meta.text,
          backgroundColor: meta.fill,
          border: `1px solid ${meta.border}`,
          '&:hover': { borderColor: status === 'out' ? palette.neutral['30'] : meta.border },
        }}
      >
        <Box
          sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: meta.dot }}
        />
        <AccessTimeIcon sx={{ fontSize: 16, color: status === 'out' ? palette.text.disabled : meta.text }} />
        {/* The bar gets crowded before the popover does; the label is the first
            thing to go, since the dot and icon still carry the state. */}
        <Box component="span" sx={{ display: { xs: 'none', lg: 'inline' } }}>
          {tc.isLoading ? <Skeleton width={56} /> : triggerLabel}
        </Box>
      </ButtonBase>

      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': 'Time clock',
            // Fixed footprint: the panel never grows past the viewport, so a
            // long day scrolls the entries list rather than pushing the total
            // off screen.
            sx: { maxHeight: 'calc(100vh - 72px)', display: 'flex' },
          },
        }}
      >
        <Box
          sx={{
            width: 368,
            maxWidth: 'calc(100vw - 32px)',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 1.5,
              px: 2.5,
              py: 2,
              borderBottom: `1px solid ${palette.divider}`,
            }}
          >
            <Box>
              <Typography
                sx={{
                  fontSize: 24,
                  fontWeight: 600,
                  lineHeight: 1.1,
                  fontVariantNumeric: 'tabular-nums',
                  color: palette.text.primary,
                }}
              >
                {clock(now)}
              </Typography>
              <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                {dayjs(now).format(`dddd, ${DATE_FORMAT}`)}
              </Typography>
            </Box>

            <IconButton size="small" aria-label="Close time clock" onClick={() => setAnchor(null)}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Box>

          <Box sx={{ px: 2.5, pt: 2, pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
              <Box
                component="span"
                sx={{
                  px: 1.5,
                  py: 0.375,
                  borderRadius: '999px',
                  fontSize: 12,
                  fontWeight: 500,
                  color: status === 'out' ? palette.text.primary : meta.text,
                  backgroundColor: status === 'out' ? palette.neutral['05'] : meta.fill,
                }}
              >
                {tc.isLoading ? <Skeleton width={72} /> : meta.label}
              </Box>

              {/* The popover shows today only. Anything historical is a report,
                  so it lives in its own screen rather than growing this panel.
                  Blue rather than brand green so it reads as "go somewhere else"
                  next to the green Clock In below. */}
              <ButtonBase
                onClick={() => {
                  setAnchor(null);
                  navigate('/reports/time');
                }}
                sx={{
                  px: 1.5,
                  py: 0.375,
                  borderRadius: '999px',
                  fontSize: 12,
                  fontWeight: 500,
                  color: palette.primary.contrastText,
                  backgroundColor: palette.informative['50'],
                  '&:hover': { backgroundColor: palette.informative['40'] },
                }}
              >
                View report
              </ButtonBase>
            </Box>

            {/* Shift and break side by side while one is running: the break total
                is what the timesheet subtracts, so it is read against the shift
                rather than hunted for in the entries below. */}
            {openShift && (
              <Box sx={{ display: 'flex', gap: 3, mt: 1.5 }}>
                {[
                  ['Shift', duration(workedMs(openShift, now))],
                  ['Break', duration(breakMs(openShift, now))],
                ].map(([label, value]) => (
                  <Box key={label}>
                    <Typography sx={{ fontSize: 12, fontWeight: 500, color: palette.text.secondary }}>
                      {label}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: 15,
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        color: palette.text.primary,
                      }}
                    >
                      {value}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}

            <Typography sx={{ mt: 1.5, mb: 0.5, fontSize: 13, fontWeight: 500, color: palette.text.primary }}>
              Notes (optional)
            </Typography>
            <CustomTextArea
              name="time-clock-notes"
              placeholder="Add any notes about your shift..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              onBlur={commitNotes}
              minRow={2}
              disableResize
            />

            {/* Breaks belong to a running shift, so the control is absent rather
                than disabled when there is none. */}
            {openShift && (
              <ButtonBase
                onClick={openBreak ? tc.endBreak : tc.startBreak}
                disabled={tc.isPending}
                sx={{
                  ...actionButton,
                  mt: 1.5,
                  color: palette.text.primary,
                  border: `1px solid ${palette.neutral['10']}`,
                  '&:hover': { backgroundColor: palette.neutral['05'] },
                }}
              >
                {openBreak ? (
                  <PlayArrowIcon sx={{ fontSize: 18 }} />
                ) : (
                  <FreeBreakfastOutlinedIcon sx={{ fontSize: 18 }} />
                )}
                {openBreak ? 'End Break' : 'Start Break'}
              </ButtonBase>
            )}

            {/* Clocking out mid-break is blocked rather than hidden: the button
                staying in place, disabled, with the reason underneath, is what
                tells someone the break is still running. Red to leave, green
                to arrive: the destructive-looking one ends the day's record. */}
            <ButtonBase
              onClick={openShift ? tc.clockOut : () => tc.clockIn(notes.trim())}
              disabled={tc.isPending || tc.isLoading || openBreak !== null}
              sx={{
                ...actionButton,
                mt: 1.25,
                fontSize: 15,
                fontWeight: 600,
                color: palette.primary.contrastText,
                backgroundColor: openShift ? palette.negative.main : palette.primary.main,
                '&:hover': {
                  backgroundColor: openShift ? palette.negative['50'] : palette.primary.dark,
                },
              }}
            >
              {openShift ? <LogoutIcon sx={{ fontSize: 18 }} /> : <LoginIcon sx={{ fontSize: 18 }} />}
              {openShift ? 'Clock Out' : 'Clock In'}
            </ButtonBase>

            {openBreak && (
              <Box
                sx={{
                  mt: 1.25,
                  px: 1.5,
                  py: 1,
                  borderRadius: '8px',
                  fontSize: 12,
                  color: palette.warning['70'],
                  backgroundColor: palette.warning['05'],
                }}
              >
                End your break before clocking out.
              </Box>
            )}
          </Box>

          <Box
            sx={{
              px: 2.5,
              pt: 1.5,
              pb: 0.5,
              borderTop: `1px solid ${palette.divider}`,
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
            }}
          >
            <Typography sx={{ mb: 0.5, fontSize: 12, fontWeight: 500, color: palette.text.secondary }}>
              Today&apos;s entries
            </Typography>

            {tc.isLoading &&
              [0, 1].map((row) => (
                <Box key={row} sx={{ py: 1, borderTop: `1px solid ${palette.neutral['05']}` }}>
                  <Skeleton width="55%" sx={{ fontSize: 14 }} />
                  <Skeleton width="30%" sx={{ fontSize: 12 }} />
                </Box>
              ))}

            {!tc.isLoading && tc.shifts.length === 0 && (
              <Typography sx={{ py: 1, fontSize: 13, color: palette.text.secondary }}>
                No entries for today.
              </Typography>
            )}

            {/* Read-only, deliberately. The log is a record of what the clock
                saw — a wrong entry is a conversation with whoever runs payroll,
                not a delete button. */}
            {tc.shifts.map((shift) => {
              const breaks = breakMs(shift, now);
              return (
                <Box
                  key={shift.uuid}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    py: 1,
                    borderTop: `1px solid ${palette.neutral['05']}`,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      sx={{ fontSize: 14, fontVariantNumeric: 'tabular-nums', color: palette.text.primary }}
                    >
                      {`${clock(shift.start)} — ${shift.end ? clock(shift.end) : 'now'}`}
                    </Typography>
                    <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                      {duration(workedMs(shift, now))}
                      {breaks > 0 && ` · break ${duration(breaks)}`}
                    </Typography>
                    {shift.notes && (
                      <Typography
                        sx={{
                          fontSize: 12,
                          color: palette.text.secondary,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {shift.notes}
                      </Typography>
                    )}
                  </Box>

                  {shift.end === null && (
                    <Box
                      component="span"
                      sx={{
                        flexShrink: 0,
                        px: 1,
                        py: 0.25,
                        borderRadius: '999px',
                        fontSize: 11,
                        fontWeight: 500,
                        color: palette.primary['80'],
                        backgroundColor: palette.primary['00'],
                      }}
                    >
                      Active
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>

          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              px: 2.5,
              py: 1.5,
              fontSize: 13,
              color: palette.text.secondary,
              borderTop: `1px solid ${palette.divider}`,
              backgroundColor: palette.neutral['05'],
            }}
          >
            <Box component="span">
              Total{' '}
              <Box component="strong" sx={{ color: palette.text.primary, fontVariantNumeric: 'tabular-nums' }}>
                {duration(totalWorked)}
              </Box>
            </Box>
            <Box component="span">
              {`${tc.shifts.length} ${tc.shifts.length === 1 ? 'shift' : 'shifts'}`}
            </Box>
          </Box>
        </Box>
      </Popover>

      {tc.snackbar}
    </>
  );
}
