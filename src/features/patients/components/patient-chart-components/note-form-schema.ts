import { z } from 'zod';
import { required, requiredSelect } from '../../../../lib/field-schemas';

export const noteFormSchema = z.object({
  text: required('Note'),
  visibleAt: z.string(),
  priority: requiredSelect('Priority'),
});

export type NoteFormValues = z.infer<typeof noteFormSchema>;

export const emptyNoteValues = (overrides: Partial<NoteFormValues> = {}): NoteFormValues => ({
  text: '',
  visibleAt: 'Scheduling',
  priority: '',
  ...overrides,
});
