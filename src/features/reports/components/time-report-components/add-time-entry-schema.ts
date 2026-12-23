import dayjs from '../../../../lib/dayjs';
import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import type { AdjustmentReasonEnum, ManualEntry, PatchedShiftAdjust, ShiftTypeEnum } from '../../../../sdk/schemas';

/** Whole minutes between two ISO instants — the Total Break the pair implies. */
export const breakMinutesBetween = (start: string, end: string) =>
  Math.max(0, Math.round(dayjs(end).diff(dayjs(start), 'minute')));

export const addTimeEntrySchema = z
  .object({
    employee: z.string().min(1, msg.select('Employee')),
    shiftType: z.string().min(1, msg.select('Shift Type')),
    // ISO instants: that is what RHFDateTimePicker stores. '' means absent.
    clockIn: z.string().min(1, msg.required('Clock In')),
    clockOut: z.string().min(1, msg.required('Clock Out')),
    breakStart: z.string(),
    breakEnd: z.string(),
    totalBreakMinutes: z.string().regex(/^\d*$/, msg.invalid('Total Break')),
    notes: z.string(),
    // Every hand-written entry and every correction says why (KAN-713 AC6/AC7).
    reason: z.string().min(1, msg.select('Reason')),
    reasonNote: z.string(),
  })
  // Mirrors the server's rules (`timeclock/serializers.py::_validate_break`) so
  // the reader sees the same message inline that a 400 would have carried.
  .superRefine((values, ctx) => {
    if (values.reason === 'other' && !values.reasonNote.trim()) {
      ctx.addIssue({ code: 'custom', path: ['reasonNote'], message: msg.required('Reason Note') });
    }
    if (!values.clockIn) return;
    const now = dayjs();
    const start = dayjs(values.clockIn);
    const end = values.clockOut ? dayjs(values.clockOut) : null;
    if (start.isAfter(now)) {
      ctx.addIssue({ code: 'custom', path: ['clockIn'], message: msg.notFuture('Clock In') });
    }
    if (end) {
      if (!end.isAfter(start)) {
        ctx.addIssue({ code: 'custom', path: ['clockOut'], message: msg.after('Clock Out', 'Clock In') });
      }
      if (end.isAfter(now)) {
        ctx.addIssue({ code: 'custom', path: ['clockOut'], message: msg.notFuture('Clock Out') });
      }
    }

    if (Boolean(values.breakStart) !== Boolean(values.breakEnd)) {
      ctx.addIssue({
        code: 'custom',
        path: [values.breakStart ? 'breakEnd' : 'breakStart'],
        message: 'Enter both break times, or neither.',
      });
      return;
    }
    if (values.breakStart) {
      const breakStart = dayjs(values.breakStart);
      const breakEnd = dayjs(values.breakEnd);
      if (!breakEnd.isAfter(breakStart)) {
        ctx.addIssue({ code: 'custom', path: ['breakEnd'], message: msg.after('Break End', 'Break Start') });
      } else if (breakStart.isBefore(start) || (end && breakEnd.isAfter(end))) {
        ctx.addIssue({ code: 'custom', path: ['breakStart'], message: 'The break must sit inside the shift.' });
      }
      return;
    }

    const minutes = Number(values.totalBreakMinutes || 0);
    if (!minutes || !end) return;
    if (end.isAfter(start) && minutes >= end.diff(start, 'minute')) {
      // Only once the shift itself is a real span — a backwards clock-out has
      // its own message, and "break longer than -60 minutes" helps nobody.
      ctx.addIssue({
        code: 'custom',
        path: ['totalBreakMinutes'],
        message: 'Break must be shorter than the shift.',
      });
    }
  });

export type AddTimeEntryValues = z.infer<typeof addTimeEntrySchema>;

/**
 * The fields both paths send. Create adds `user` on top; Edit sends them as
 * they are — one builder, so the two cannot drift apart.
 *
 * `satisfies` rather than an annotation: every field of `PatchedShiftAdjust` is
 * optional, and widening to it would lose the `clock_in` that `ManualEntry`
 * requires.
 */
export const toAdjust = (values: AddTimeEntryValues) => ({
  shift_type: values.shiftType as ShiftTypeEnum,
  clock_in: values.clockIn,
  clock_out: values.clockOut || null,
  break_start: values.breakStart || null,
  break_end: values.breakEnd || null,
  break_minutes: Number(values.totalBreakMinutes || 0),
  notes: values.notes,
  reason: values.reason as AdjustmentReasonEnum,
  reason_note: values.reasonNote,
}) satisfies PatchedShiftAdjust;

export const toManualEntry = (values: AddTimeEntryValues): ManualEntry => ({
  user: values.employee,
  ...toAdjust(values),
});
