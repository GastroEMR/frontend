import { describe, expect, it } from 'vitest';
import { chatFilterParams, chatFiltersFromUrl, toggleChatFilter } from './chat-filters';

describe('chat quick filters', () => {
  it('keeps urgent and unread selected together', () => {
    expect(toggleChatFilter([], 'Urgent')).toEqual(['Urgent']);
    expect(toggleChatFilter(['Urgent'], 'Unread')).toEqual(['Urgent', 'Unread']);
    expect(chatFilterParams(['Urgent', 'Unread'])).toEqual({ urgent: true, unread: true });
  });

  it('removes only the selected filter and leaves the other one alone', () => {
    expect(toggleChatFilter(['Urgent', 'Unread'], 'Urgent')).toEqual(['Unread']);
    expect(toggleChatFilter(['Urgent', 'Unread'], 'Unread')).toEqual(['Urgent']);
  });

  it('reads the filters back from the URL so they survive a refresh', () => {
    expect(chatFiltersFromUrl(new URLSearchParams('filter=urgent&filter=unread'))).toEqual(['Urgent', 'Unread']);
    expect(chatFiltersFromUrl(new URLSearchParams('filter=unread&thread=x'))).toEqual(['Unread']);
    expect(chatFiltersFromUrl(new URLSearchParams('filter=bogus'))).toEqual([]);
  });
});
