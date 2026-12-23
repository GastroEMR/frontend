import { z } from 'zod';
import { requiredSelect } from '../../../../lib/field-schemas';

/** Picked from the practice directory. */
export const providerSchema = z.object({
  provider: requiredSelect('Provider'),
});

export type ProviderFormValues = z.infer<typeof providerSchema>;
