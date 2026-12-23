import { describe, expect, it } from 'vitest';
import type { ChatConversation } from '../../../sdk/schemas';
import { summariseThreads, toMessageThread } from './use-dashboard-threads';

const conversation = (overrides: Partial<ChatConversation> = {}): ChatConversation =>
  ({
    id: 'c-1',
    conversation_type: 'DIRECT',
    subject: null,
    participant: { person: { name: 'Elena Petrova' } },
    last_message_preview: 'See you Tuesday',
    last_message_at: null,
    unread_count: 2,
    has_urgent: true,
    ...overrides,
  }) as unknown as ChatConversation;

describe('toMessageThread', () => {
  it('names a 1:1 thread after the other side', () => {
    expect(toMessageThread(conversation())).toEqual({
      id: 'c-1', name: 'Elena Petrova', preview: 'See you Tuesday', at: '', unread: 2, urgent: true,
    });
  });

  it('names a group after its subject', () => {
    expect(toMessageThread(conversation({ conversation_type: 'GROUP', subject: 'IBD Huddle' })).name).toBe('IBD Huddle');
  });
});

describe('summariseThreads', () => {
  it('shows eight rows but counts unread across all of them', () => {
    const rows = Array.from({ length: 10 }, (_, i) => conversation({ id: `c-${i}`, unread_count: 1 }));
    const summary = summariseThreads(rows);
    expect(summary.threads).toHaveLength(8);
    expect(summary.unread).toBe(10);
  });

  it('lists only unread threads, so read and empty conversations stay off the card', () => {
    const rows = [
      conversation({ id: 'unread', unread_count: 1 }),
      conversation({ id: 'read', unread_count: 0 }),
      conversation({ id: 'empty', unread_count: 0, last_message_preview: null }),
    ];
    expect(summariseThreads(rows).threads.map((t) => t.id)).toEqual(['unread']);
  });
});
