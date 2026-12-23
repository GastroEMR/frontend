import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import { getApiErrorMessage, isForbidden } from './error-message';

describe('getApiErrorMessage', () => {
  it('reads DRF\'s bare field errors', () => {
    const error = new ApiError(400, { current_password: ['That is not your current password.'] });
    expect(getApiErrorMessage(error)).toBe('Current password: That is not your current password.');
  });

  it('reads a bare `detail` without a field prefix', () => {
    expect(getApiErrorMessage(new ApiError(403, { detail: 'Not a patient portal account.' })))
      .toBe('Not a patient portal account.');
  });

  it('still reads the enveloped shape', () => {
    const error = new ApiError(400, { error: { message: 'Validation failed.', details: { zip: ['ZIP Code is invalid.'] } } });
    expect(getApiErrorMessage(error)).toBe('Zip: ZIP Code is invalid.');
  });

  it('falls back when the body says nothing', () => {
    expect(getApiErrorMessage(new ApiError(400, {}), 'Try again.')).toBe('HTTP 400');
  });

  it('never shows a server error\'s body', () => {
    // A debug page, a proxy's boilerplate, a stack trace — not for a patient.
    const page = '<!DOCTYPE html><html><body><h1>AttributeError at /api/x/</h1></body></html>';
    expect(getApiErrorMessage(new ApiError(500, page), 'Try again.')).toBe('Try again.');
    expect(getApiErrorMessage(new ApiError(502, { detail: 'Bad gateway' }), 'Try again.')).toBe('Try again.');
    expect(getApiErrorMessage(new ApiError(500, {}), 'Try again.')).toBe('Try again.');
  });
});

describe('isForbidden', () => {
  it('is true only for a 403', () => {
    expect(isForbidden(new ApiError(403, { detail: 'You do not have permission to perform this action.' }))).toBe(true);
    expect(isForbidden(new ApiError(404, {}))).toBe(false);
    expect(isForbidden(new Error('x'))).toBe(false);
    expect(isForbidden(null)).toBe(false);
  });
});
