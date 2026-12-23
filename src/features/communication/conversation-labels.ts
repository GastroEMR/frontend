import dayjs from '../../lib/dayjs';
import type { ChatConversation } from '../../sdk/schemas';
import { DATE_FORMAT } from '../../lib/formatters';

/** List rows show a time for today and a date for anything older. */
export function listTimestamp(iso: string | null) {
  if (!iso) return '';
  const at = dayjs(iso);
  return at.isSame(dayjs(), 'day') ? at.format('h:mm A') : at.format(DATE_FORMAT);
}

/**
 * What a conversation is called in a list. A group has no "other side" —
 * `participant` is whichever member the serializer happened to pick — so it
 * reads the group's own name.
 */
export function conversationName(conversation: ChatConversation): string {
  if (conversation.conversation_type === 'GROUP') return conversation.subject ?? 'Group';
  return conversation.participant?.person?.name ?? conversation.subject ?? 'Unknown';
}
