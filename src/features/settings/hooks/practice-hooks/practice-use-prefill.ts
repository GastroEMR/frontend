import { useEffect, useRef } from 'react';
import type { FieldValues, UseFormReset } from 'react-hook-form';

/**
 * Fills a drawer's form from the record it is editing, and refills it when a
 * fresher copy of that record arrives.
 *
 * `defaultValues` alone is not enough for either drawer here: both are kept
 * mounted, so their defaults are read once while nothing is being edited and
 * every later Edit would open blank.
 *
 * Tracks the *object* it last read rather than its id, because the record is
 * refetched by id and the second, fuller copy has to win. The guard is
 * `isDirty`: a later arrival refreshes a form nobody has touched and is ignored
 * once they have, so a background refetch cannot wipe what was half-typed.
 */
export function usePrefillOnOpen<TRecord, TValues extends FieldValues>(
  open: boolean,
  editing: TRecord | null,
  isDirty: boolean,
  reset: UseFormReset<TValues>,
  valuesFrom: (record: TRecord) => TValues,
  emptyValues: TValues,
  onReset?: () => void,
) {
  // `undefined` means "nothing loaded yet", which is distinct from the `null`
  // that means "loaded, and it is a create".
  const loadedFrom = useRef<TRecord | null | undefined>(undefined);

  useEffect(() => {
    if (!open) {
      loadedFrom.current = undefined;
      return;
    }

    if (loadedFrom.current === editing) return;
    // Not the first load, and the user has started typing — leave their work.
    if (loadedFrom.current !== undefined && isDirty) return;

    loadedFrom.current = editing;
    reset(editing ? valuesFrom(editing) : emptyValues);
    onReset?.();
    // `valuesFrom`, `emptyValues` and `onReset` are module constants or stable
    // callbacks at both call sites; listing them would re-run this on every
    // render and fight the `isDirty` guard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, isDirty, reset]);
}
