import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { fieldErrorsFrom } from './api-error';

/**
 * Puts the server's rejections under the boxes that caused them.
 *
 * A 400 from DRF names its fields — `{"npi": ["Ensure this field has no more
 * than 10 characters."]}` — and a form that shows that at its foot makes the
 * reader hunt for which of forty inputs it means. `setError` on the matching
 * field puts it under the box instead, and focuses the first one so a long
 * drawer scrolls to the problem.
 *
 * `resolve` maps an API field name onto a form path, because the two are not
 * the same shape: the API's `npi` is a row inside this form's Identifications
 * list, and its `first_name` is `firstName` here.
 *
 * Returns true when every field error found a home. False means at least one
 * had nowhere to go and the caller should still say something in the footer —
 * silently dropping a rejection is how a save looks like it worked.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  resolve: (apiField: string) => Path<T> | null,
): boolean {
  const errors = Object.entries(fieldErrorsFrom(error));
  if (errors.length === 0) return false;

  let placed = 0;

  errors.forEach(([apiField, message]) => {
    const path = resolve(apiField);
    if (!path) return;

    // Only the first steals focus; the rest would fight over it.
    setError(path, { type: 'server', message }, { shouldFocus: placed === 0 });
    placed += 1;
  });

  return placed === errors.length;
}
