import type { InterviewSectionId } from './sections';
import type { InterviewAnswers } from './schema';

/** Any text typed, box ticked or row added anywhere under `value`. */
const anyFilled = (value: unknown): boolean => {
  if (typeof value === 'string') return value.trim() !== '';
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.some(anyFilled);
  if (value && typeof value === 'object') return Object.values(value).some(anyFilled);
  return false;
};

/**
 * Which sections count as answered for the rail's ticks and the progress
 * bar: anything in it filled — what the desk pre-filled counts too — except
 * Consents, which is only done once all three of its required answers are.
 */
export function answeredSections(answers: InterviewAnswers): Set<InterviewSectionId> {
  // Marital status is stored with demographics but asked under Social History.
  const { marital_status, marital_status_other, ...demographics } = answers.demographics;
  const done: Record<InterviewSectionId, boolean> = {
    patient: anyFilled(answers.notes),
    email: anyFilled(answers.preferred_email),
    demographics: anyFilled(demographics),
    allergies: anyFilled(answers.allergies),
    immunizations: anyFilled(answers.immunizations),
    studies: anyFilled(answers.studies),
    conditions: anyFilled(answers.conditions),
    procedures: anyFilled(answers.procedures),
    social: anyFilled([answers.social, marital_status, marital_status_other]),
    consents: !!(answers.consents.medication_history && answers.consents.share_data && answers.reviewed_with),
  };
  return new Set((Object.keys(done) as InterviewSectionId[]).filter((id) => done[id]));
}
