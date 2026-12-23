import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { shouldRetry } from './query-client';

describe('shouldRetry', () => {
  it('never retries a refusal or another client error', () => {
    expect(shouldRetry(0, new ApiError(403, { detail: 'nope' }))).toBe(false);
    expect(shouldRetry(0, new ApiError(404, {}))).toBe(false);
  });

  it('retries a server or network failure once', () => {
    expect(shouldRetry(0, new ApiError(500, ''))).toBe(true);
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetry(1, new TypeError('Failed to fetch'))).toBe(false);
  });
});
