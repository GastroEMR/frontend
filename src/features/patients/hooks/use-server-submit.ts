import { useState } from 'react';
import type { FieldValues, Path, UseFormHandleSubmit, UseFormSetError } from 'react-hook-form';
import { describeApiError } from '../../../lib/api-error';
import { applyServerFieldErrors } from '../../../lib/form-errors';

/**
 * Submit through `onSave`; a rejection goes under the fields it names, and
 * whatever has no field shows beside the buttons.
 */
export function useServerSubmit<T extends FieldValues>(
  handleSubmit: UseFormHandleSubmit<T>,
  setError: UseFormSetError<T>,
  onSave: (values: T) => Promise<unknown>,
  /** Only the API fields whose form name differs; the rest keep their name. */
  paths: Record<string, Path<T>>,
  fallback = "We couldn't save your changes. Please try again.",
) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await onSave(values);
    } catch (error) {
      const allPlaced = applyServerFieldErrors(error, setError, (field) => paths[field] ?? (field as Path<T>));
      setSubmitError(allPlaced ? null : describeApiError(error, fallback));
    }
  });
  return { submit, submitError };
}
