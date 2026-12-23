import { describe, it, expect, vi } from 'vitest';
import { ApiError } from '../api/client';
import { applyServerFieldErrors } from './form-errors';

/**
 * The whole point is placement: a rejection has to land under the box that
 * caused it. When it cannot, the caller must be told so it can still say
 * something — a dropped rejection is a save that looks like it worked.
 */
const rejection = (body: unknown) => new ApiError(400, body, 'HTTP 400');

describe('applyServerFieldErrors', () => {
  it('sets each field error on the path it resolves to', () => {
    const setError = vi.fn();

    const allPlaced = applyServerFieldErrors(
      rejection({ npi: ['Ensure this field has no more than 10 characters.'] }),
      setError,
      () => 'identifications.0.value',
    );

    expect(allPlaced).toBe(true);
    expect(setError).toHaveBeenCalledWith(
      'identifications.0.value',
      { type: 'server', message: 'Ensure this field has no more than 10 characters.' },
      { shouldFocus: true },
    );
  });

  it('focuses only the first, so several do not fight over it', () => {
    const setError = vi.fn();

    applyServerFieldErrors(
      rejection({ npi: ['too long'], email: ['already used'] }),
      setError,
      (field) => field,
    );

    expect(setError.mock.calls[0][2]).toEqual({ shouldFocus: true });
    expect(setError.mock.calls[1][2]).toEqual({ shouldFocus: false });
  });

  it('reports false when a field has nowhere to go, so the footer still speaks', () => {
    const setError = vi.fn();

    const allPlaced = applyServerFieldErrors(
      rejection({ npi: ['too long'], something_else: ['no input for this'] }),
      setError,
      (field) => (field === 'npi' ? 'identifications.0.value' : null),
    );

    expect(allPlaced).toBe(false);
    expect(setError).toHaveBeenCalledTimes(1);
  });

  it('leaves non-field problems to the footer', () => {
    const setError = vi.fn();

    // `detail` and `non_field_errors` name no field, so neither is placed.
    expect(applyServerFieldErrors(rejection({ detail: 'Nope.' }), setError, () => 'x')).toBe(false);
    expect(
      applyServerFieldErrors(rejection({ non_field_errors: ['Nope.'] }), setError, () => 'x'),
    ).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it('ignores anything that is not a rejection with a body', () => {
    const setError = vi.fn();

    expect(applyServerFieldErrors(new Error('offline'), setError, () => 'x')).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
