import { describe, expect, it } from 'vitest';
import dayjs from '../../../../lib/dayjs';
import type { ChatMessage, PortalConversation } from '../../../../sdk/schemas';
import { logRows, nameParts, threadIdentity, whenLabel } from './thread-format';

const today = dayjs('2026-09-17T15:00:00');

function message(partial: Partial<ChatMessage> & { created_at: string }): ChatMessage {
  return {
    id: partial.created_at,
    conversation_id: 'c',
    body: 'hi',
    is_urgent: false,
    sender_participant_id: 'nurse',
    sender_name: 'Nurse Test',
    sender_role: 'Nurse',
    sender_person_type: 'STAFF',
    author: 'Nurse Test',
    is_mine: false,
    read_count: 0,
    updated_at: partial.created_at,
    ...partial,
  };
}

describe('logRows', () => {
  it('collapses consecutive messages from one sender on one day into a run', () => {
    const rows = logRows(
      [message({ created_at: '2026-09-17T09:00:00' }), message({ created_at: '2026-09-17T09:01:00' })],
      today,
    );
    expect(rows.map((row) => row.run)).toEqual([false, true]);
    expect(rows[0].day).toBe('Today');
    expect(rows[1].day).toBeUndefined();
  });

  it('breaks the run when the sender changes', () => {
    const rows = logRows(
      [
        message({ created_at: '2026-09-17T09:00:00' }),
        message({ created_at: '2026-09-17T09:01:00', is_mine: true, sender_participant_id: 'me' }),
        message({ created_at: '2026-09-17T09:02:00', is_mine: true, sender_participant_id: 'me' }),
      ],
      today,
    );
    expect(rows.map((row) => row.run)).toEqual([false, false, true]);
  });

  it('breaks the run across a day boundary and labels the new day', () => {
    const rows = logRows(
      [message({ created_at: '2026-09-16T23:59:00' }), message({ created_at: '2026-09-17T00:01:00' })],
      today,
    );
    expect(rows.map((row) => row.run)).toEqual([false, false]);
    expect(rows.map((row) => row.day)).toEqual(['Yesterday', 'Today']);
  });

  it('dates older days in full', () => {
    expect(logRows([message({ created_at: '2026-09-01T10:00:00' })], today)[0].day).toBe('09-01-2026');
  });
});

describe('whenLabel', () => {
  it('shows a time today, a weekday this week, a date beyond it, and nothing for null', () => {
    expect(whenLabel('2026-09-17T08:05:00', today)).toBe('8:05 AM');
    expect(whenLabel('2026-09-14T08:05:00', today)).toBe('Monday');
    expect(whenLabel('2026-09-07T08:05:00', today)).toBe('09-07-2026');
    expect(whenLabel(null, today)).toBe('');
  });
});

describe('nameParts', () => {
  it('splits two words, keeps one, and ignores extra spaces', () => {
    expect(nameParts('Henna West')).toEqual({ firstName: 'Henna', lastName: 'West' });
    expect(nameParts('Henna')).toEqual({ firstName: 'Henna', lastName: '' });
    expect(nameParts('  Dr   Ada   Lovelace  ')).toEqual({ firstName: 'Dr', lastName: 'Lovelace' });
  });
});

describe('threadIdentity', () => {
  const nurse = { person: { uuid: 'u', name: 'Alice Chat', avatar_url: 'a.png' } } as PortalConversation['participant'];

  it('names a group by its subject, never a member', () => {
    expect(threadIdentity({ conversation_type: 'GROUP', subject: 'Prep class', participant: nurse })).toEqual({ name: 'Prep class', avatarUrl: '' });
    expect(threadIdentity({ conversation_type: 'GROUP', subject: null, participant: nurse }).name).toBe('Group');
  });

  it('names a 1:1 by the other side', () => {
    expect(threadIdentity({ conversation_type: 'DIRECT', subject: null, participant: nurse })).toEqual({ name: 'Alice Chat', avatarUrl: 'a.png' });
    expect(threadIdentity({ conversation_type: 'DIRECT', subject: null, participant: null }).name).toBe('Care team');
  });
});
