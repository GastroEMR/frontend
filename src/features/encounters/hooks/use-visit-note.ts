import { useMemo } from 'react';
import { isForbidden } from '../../../api/error-message';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getSchedulingAppointmentsTriageFormRetrieveQueryKey,
  useSchedulingAppointmentsTriageFormRetrieve,
  useSchedulingAppointmentsTriageFormUpdate,
  schedulingVisitNotesSignDestroy,
  useSchedulingVisitNotesSignCreate,
} from '../../../sdk/scheduling-triage';
import {
  useSettingsDocumentsNoteTemplatesList,
  useSettingsDocumentsNoteTemplatesRetrieve,
  useSettingsDocumentsTemplateFieldsList,
} from '../../../sdk/settings-documents-note-templates';
import {
  isAnswered, templateForCareType, toVisitNoteTemplate,
  type VisitNoteField, type VisitNoteTemplate, type VisitNoteValue,
} from '../constants/visit-note-templates';
import { NOTE_DATE, parseNoteDate } from '../data/note-values';

/** KAN-1817: a date row files `YYYY-MM-DD` (the API refuses anything else) — an
 *  older note's wording is re-written, and text that names no date is what the
 *  picker shows it as: blank. */
const asStored = (field: VisitNoteField, value: VisitNoteValue) =>
  (field.control === 'date' && typeof value === 'string' ? parseNoteDate(value)?.format(NOTE_DATE) ?? '' : value);

/** A saved note's answers (keyed by question) as the template's field values (keyed by field); `fresh` fills the
 *  template's default text where nothing was written. Also the portal's visit summary (KAN-1890). */
export function noteValues(template: VisitNoteTemplate, answers: Record<string, VisitNoteValue>, fresh = false) {
  return Object.fromEntries(
    template.sections.flatMap((section) => section.fields)
      // An answer that is just the field's own label is the section heading
      // an older save filed under the same key, not something typed.
      .map((field) => [field, answers[field.label] === field.label ? '' : answers[field.label] ?? (fresh ? field.defaultText ?? '' : '')] as const)
      // A header row saved blank was cleared on purpose — keep it blank
      // rather than let the visit's value refill it.
      .filter(([field, value]) => isAnswered(value) || (field.type === 'auto' && field.label in answers))
      .map(([field, value]) => [field.key, value] as const),
  );
}

/** The active Settings note templates as the visit note draws them. Shared by
 *  the note and the encounter rail's history (same query keys, one cache).
 *  `savedId`: the template a saved note was written on — fetched on its own and
 *  added when it has since been marked inactive, so the note still opens on it. */
export function useNoteTemplates(enabled = true, savedId?: string | null) {
  // ponytail: first 100 active templates, no paging — a practice has a few dozen.
  const templateList = useSettingsDocumentsNoteTemplatesList({ is_active: true, page_size: 100 }, { query: { enabled } });
  const catalog = useSettingsDocumentsTemplateFieldsList({ query: { staleTime: Infinity, enabled } });
  const listed = templateList.data?.data.results;
  const missing = Boolean(savedId) && !!listed && !listed.some((row) => row.uuid === savedId);
  const own = useSettingsDocumentsNoteTemplatesRetrieve(savedId ?? '', { query: { enabled: enabled && missing } });
  const templates = useMemo(() => {
    const fieldByKey = new Map((catalog.data?.data ?? []).map((field) => [field.key, field]));
    const rows = [...(listed ?? []), ...(missing && own.data ? [own.data.data] : [])];
    return rows.map((row) => toVisitNoteTemplate(row, fieldByKey));
  }, [listed, missing, own.data, catalog.data]);
  return {
    templates,
    isPending: templateList.isPending || catalog.isPending || (missing && own.isPending),
    /** The role may not use note templates (403) — not the same as Settings having none. */
    forbidden: isForbidden(templateList.error),
  };
}

/**
 * One visit's note.
 *
 * Answers are stored against the **question**, not against a field key — that
 * is what makes a saved note readable on its own, without this repo's template
 * catalogue to decode it. Reading one back matches those questions to the
 * fields of whichever template the note names. The templates are the active
 * Settings note templates; the note keeps a link to the one it was opened from.
 */
export function useVisitNote(appointmentUuid: string, careType?: string) {
  const queryClient = useQueryClient();
  const note = useSchedulingAppointmentsTriageFormRetrieve(appointmentUuid, {
    query: { enabled: Boolean(appointmentUuid) },
  });
  const save = useSchedulingAppointmentsTriageFormUpdate();
  const sign = useSchedulingVisitNotesSignCreate();
  // The generated DELETE takes no body; the reason goes in one, as the generated POSTs send theirs.
  const withdraw = useMutation({
    mutationFn: ({ uuid, reason }: { uuid: string; reason: string }) => schedulingVisitNotesSignDestroy(uuid, {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    }),
  });
  const saved = note.data?.data ?? null;
  const refresh = () => queryClient.invalidateQueries({
    queryKey: getSchedulingAppointmentsTriageFormRetrieveQueryKey(appointmentUuid),
  });

  const { templates, isPending: templatesPending, forbidden: templatesForbidden } = useNoteTemplates(true, saved?.template);

  // The saved note's own template, else (an older note) the one of the same
  // name, else the care type's default.
  const template = useMemo(
    () => templates.find((row) => row.id === saved?.template)
      ?? templates.find((row) => row.title === saved?.form_name)
      ?? templateForCareType(templates, careType),
    [templates, saved, careType],
  );
  // Not yet written on this template: open with its default text (KAN-1957).
  const values = useMemo(
    () => (template ? noteValues(template, (saved?.answers ?? {}) as Record<string, VisitNoteValue>, saved?.template !== template.id) : {}),
    [saved, template],
  );

  const write = async (chosen: VisitNoteTemplate, current: Record<string, VisitNoteValue>, draft = false) => {
    // The note files the whole form, not just what was typed into it: the
    // template's own printed lines — a section's heading and its fixed items —
    // go with the answers, so a saved note reads as the document it was.
    const printed = chosen.sections.flatMap((section) => [
      // Skipped when a field carries the same name: the heading and the answer
      // would share one key, and the heading would come back as the answer.
      ...(section.title && !section.fields.some((field) => field.label === section.title)
        ? [[section.title, section.title] as const] : []),
      ...(section.note ? [[`${section.title || 'Note'} — items`, section.note] as const] : []),
    ]);
    const answers = Object.fromEntries([
      ...printed,
      ...chosen.sections.flatMap((section) => section.fields)
        .filter((field) => isAnswered(current[field.key]) || (field.type === 'auto' && typeof current[field.key] === 'string'))
        .map((field) => [field.label, asStored(field, current[field.key])] as const),
    ]);
    const response = await save.mutateAsync({
      uuid: appointmentUuid,
      data: { template: chosen.id, form_name: chosen.title, answers, save_as_draft: draft },
    });
    return response.data;
  };

  return {
    /** Every active Settings template, plus the saved note's own if it is now inactive — the picker's options. */
    templates,
    /** What the screen opens on: the template that was saved, and its answers. Null when Settings has none. */
    template,
    /** The template list was refused (KAN-2456): say Access denied, not "no templates". */
    templatesForbidden,
    values,
    /** Nothing saved yet (the GET serves an unsaved row, `created_at` null): the note opens with the visit's seeds. */
    isNew: !saved?.created_at,
    /** KAN-2095: the patient interview's history answers by catalog key (empty once signed) — fills blank questions. */
    intake: saved?.intake ?? {},
    /** Signed notes are the chart's copy: the screen reads, never writes. */
    signed: saved?.status === 'signed' ? saved : null,
    isLoading: note.isPending || templatesPending,
    isSaving: save.isPending || sign.isPending || withdraw.isPending,
    save: async (chosen: VisitNoteTemplate, current: Record<string, VisitNoteValue>) => {
      await write(chosen, current, true);
      void refresh();
    },
    /** Save & Sign: the answers are filed first, then the signature locks them. */
    signAndLock: async (chosen: VisitNoteTemplate, current: Record<string, VisitNoteValue>, signedName: string) => {
      const row = await write(chosen, current);
      await sign.mutateAsync({ uuid: row.uuid, data: { signed_name: signedName } });
      void refresh();
    },
    /** `reason` is required: it is kept in the audit log with who unlocked the note and when. */
    withdrawSignature: async (reason: string) => {
      if (!saved) return;
      await withdraw.mutateAsync({ uuid: saved.uuid, reason });
      void refresh();
    },
  };
}
