import { z } from 'zod';
import { requiredSelect } from '../../../../lib/field-schemas';

export const eligibilityProviderSchema = z.object({ provider: requiredSelect('Provider') });
export type EligibilityProviderValues = z.infer<typeof eligibilityProviderSchema>;
