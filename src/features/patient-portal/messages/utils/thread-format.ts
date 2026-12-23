import dayjs, { type Dayjs } from '../../../../lib/dayjs';
import type { ChatMessage, PortalConversation } from '../../../../sdk/schemas';
import { DATE_FORMAT } from '../../../../lib/formatters';

/**
 * One row of the thread log: the message, whether it continues a run from
 * the same sender, and the day label to draw above it (first row of each day).
 */
export interface LogRow {
  message: ChatMessage;
  /** Same sender as the row above, on the same calendar day — no repeated name, tight gap. */
  run: boolean;
  day?: string;
}

function senderKey(message: ChatMessage) {
  return message.is_mine ? 'me' : (message.sender_participant_id ?? message.sender_name);
}

function dayLabel(at: Dayjs, today: Dayjs) {
  if (at.isSame(today, 'day')) return 'Today';
  if (at.isSame(today.subtract(1, 'day'), 'day')) return 'Yesterday';
  return at.format(DATE_FORMAT);
}

/** Rows for the log, oldest first. Bubbles carry only a time, so the day boundary is drawn here. */
export function logRows(messages: readonly ChatMessage[], today = dayjs()): LogRow[] {
  const rows: LogRow[] = [];
  for (const message of messages) {
    const at = dayjs(message.created_at);
    const previous = rows[rows.length - 1]?.message;
    const sameDay = previous ? at.isSame(dayjs(previous.created_at), 'day') : false;
    rows.push({
      message,
      run: Boolean(previous) && sameDay && senderKey(previous!) === senderKey(message),
      ...(sameDay ? {} : { day: dayLabel(at, today) }),
    });
  }
  return rows;
}

/** The list row's right-hand label: a time today, a weekday this week, a date beyond it. */
export function whenLabel(iso: string | null, today = dayjs()): string {
  if (!iso) return '';
  const at = dayjs(iso);
  if (at.isSame(today, 'day')) return at.format('h:mm A');
  if (at.isAfter(today.subtract(6, 'day').startOf('day'))) return at.format('dddd');
  return at.format(DATE_FORMAT);
}

/** What a thread is called and pictured by: a group by its name, a 1:1 by the person on the other side. */
export function threadIdentity(
  thread: Pick<PortalConversation, 'conversation_type' | 'subject' | 'participant'> | undefined,
): { name: string; avatarUrl: string } {
  if (thread?.conversation_type === 'GROUP') return { name: thread.subject || 'Group', avatarUrl: '' };
  const person = thread?.participant?.person;
  return { name: person?.name ?? 'Care team', avatarUrl: person?.avatar_url ?? '' };
}

/** Split a display name for `UserAvatar`'s initials. */
export function nameParts(name: string): { firstName: string; lastName: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { firstName: words[0] ?? '', lastName: words.length > 1 ? words[words.length - 1] : '' };
}
