import { Box, Typography } from '@mui/material';
import dayjs from '../../../lib/dayjs';
import { MaterialSymbol, type MaterialSymbolName } from '../../../components/common';
import { palette } from '../../../theme/palette';
import type { TaskEvent } from '../types';
import { DATETIME_FORMAT } from '../../../lib/formatters';

type Kind = TaskEvent['kind'];

/** What each entry says and the glyph on its mark. */
const META: Record<Kind, { verb: string; icon: MaterialSymbolName }> = {
  created: { verb: 'created the task', icon: 'add' },
  assigned: { verb: 'assigned the task', icon: 'person' },
  claimed: { verb: 'took the task', icon: 'back_hand' },
  started: { verb: 'started working on it', icon: 'play_arrow' },
  completed: { verb: 'completed the task', icon: 'done' },
  reopened: { verb: 'reopened the task', icon: 'restart_alt' },
  cancelled: { verb: 'cancelled the task', icon: 'cancel' },
  snoozed: { verb: 'snoozed the task', icon: 'snooze' },
  unsnoozed: { verb: 'unsnoozed the task', icon: 'snooze' },
  priority_changed: { verb: 'changed the priority', icon: 'edit' },
  due_changed: { verb: 'changed the due date', icon: 'event' },
  patient_changed: { verb: 'changed the patient', icon: 'person' },
  location_changed: { verb: 'changed the location', icon: 'location_on' },
  subject_changed: { verb: 'changed the subject', icon: 'edit' },
  message_changed: { verb: 'changed the message', icon: 'edit' },
  type_changed: { verb: 'changed the type', icon: 'edit' },
  comment: { verb: 'commented', icon: 'comment' },
};

/** Kinds whose `detail` is a new value rather than a note. */
const VALUE_KINDS = new Set<Kind>([
  'assigned', 'priority_changed', 'due_changed', 'patient_changed', 'location_changed', 'snoozed', 'subject_changed', 'type_changed',
]);

/** Marks that signal an outcome get a tinted ring; the rest stay neutral. */
const TONE: Partial<Record<Kind, { fg: string; bg: string }>> = {
  completed: { fg: palette.positive.main, bg: palette.positive['01'] },
  cancelled: { fg: palette.negative.main, bg: palette.negative['01'] },
  started: { fg: palette.primary.main, bg: palette.primary['00'] },
  reopened: { fg: palette.warning['70'], bg: palette.warning['01'] },
};

function valueText(event: TaskEvent): string {
  const { detail } = event;
  if (!detail) return '';
  if (event.kind === 'assigned') return `to ${detail}`;
  if (event.kind === 'snoozed') return `until ${dayjs(detail).format(DATETIME_FORMAT)}`;
  return `to ${detail}`;
}

/** State changes, oldest first, on a rail; comments never appear here. */
export default function TaskTimeline({ events }: { events: TaskEvent[] }) {
  const rows = events.filter((e) => e.kind !== 'comment');
  if (rows.length === 0) {
    return <Typography sx={{ fontSize: 13, color: palette.text.disabled, py: 2, textAlign: 'center' }}>Nothing has happened yet.</Typography>;
  }
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {rows.map((event, index) => {
        const meta = META[event.kind];
        const tone = TONE[event.kind] ?? { fg: palette.neutral['60'], bg: palette.neutral['05'] };
        const who = event.actor?.full_name ?? 'System';
        const value = VALUE_KINDS.has(event.kind) ? valueText(event) : '';
        // A value event's note rides in `note` (a reassign's); other events say theirs in `detail`.
        const note = VALUE_KINDS.has(event.kind) ? event.note : event.detail;
        const last = index === rows.length - 1;
        return (
          <Box component="li" key={event.uuid} sx={{ display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr)', columnGap: 1.5, pb: last ? 0 : 2 }}>
            <Box sx={{ width: 28, height: 28, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: tone.fg, backgroundColor: tone.bg, border: `1px solid ${palette.solid.white}`, boxShadow: `0 0 0 1px ${palette.stroke['02']}`, flexShrink: 0 }}>
              <MaterialSymbol name={meta.icon} size={15} />
            </Box>
            <Box sx={{ minWidth: 0, pt: 0.5 }}>
              <Typography sx={{ fontSize: 13, lineHeight: 1.5, color: palette.text.primary }}>
                <Box component="span" sx={{ fontWeight: 600 }}>{who}</Box> {meta.verb}
                {value && <Box component="span" sx={{ fontWeight: 500 }}> {value}</Box>}
              </Typography>
              <Typography sx={{ fontSize: 11, color: palette.text.disabled, mt: 0.25 }}>
                {dayjs(event.created_at).format(DATETIME_FORMAT)}
              </Typography>
              {note && (
                <Box sx={{ mt: 0.75, px: 1.25, py: 0.75, borderLeft: `3px solid ${tone.fg}`, borderRadius: '0 6px 6px 0', backgroundColor: palette.neutral['00'] }}>
                  <Typography sx={{ fontSize: 13, lineHeight: 1.5, color: palette.text.primary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{note}</Typography>
                </Box>
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
