import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/client';
import { describeAuthError } from './auth-error-message';

const FALLBACK = 'fallback message';

describe('describeAuthError', () => {
  it('prefers the project envelope message', () => {
    const error = new ApiError(400, { error: { message: 'Account is locked.' } });

    expect(describeAuthError(error, FALLBACK)).toBe('Account is locked.');
  });

  it('reads a stock DRF non-field error', () => {
    const error = new ApiError(400, { detail: 'No active account found.' });

    expect(describeAuthError(error, FALLBACK)).toBe('No active account found.');
  });

  it('reads the first DRF field error', () => {
    const error = new ApiError(400, { email: ['Enter a valid email address.'] });

    expect(describeAuthError(error, FALLBACK)).toBe('Enter a valid email address.');
  });

  it('reads a plain string body', () => {
    const error = new ApiError(400, 'Reset link already used.');

    expect(describeAuthError(error, FALLBACK)).toBe('Reset link already used.');
  });

  it('never leaks the bare "HTTP <status>" placeholder', () => {
    // What the password-reset endpoints actually produce: empty body, so
    // ApiError.message is "HTTP 400".
    const error = new ApiError(400, undefined);

    expect(describeAuthError(error, FALLBACK)).toBe(FALLBACK);
  });

  it('explains a rate limit when the body is empty', () => {
    const error = new ApiError(429, undefined);

    expect(describeAuthError(error, FALLBACK)).toMatch(/too many attempts/i);
  });

  it('still prefers the backend message on a 429', () => {
    const error = new ApiError(429, { detail: 'Try again in 5 minutes.' });

    expect(describeAuthError(error, FALLBACK)).toBe('Try again in 5 minutes.');
  });

  it('falls back for a non-API error', () => {
    expect(describeAuthError(new TypeError('network down'), FALLBACK)).toBe('network down');
  });
});
