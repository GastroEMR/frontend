import { z } from 'zod';
import { msg } from '../../../../lib/field-schemas';
import {
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
} from '../../constants/practice-constants/role-constants';

/**
 * Validation for one role.
 *
 * A factory, because the duplicate-name check needs the names that already
 * exist — the same reason `buildLocationSchema` is one. The whole list is
 * loaded on this screen (a practice defines tens of roles), so unlike the user
 * drawer's email this check can honestly see every other row. The API still
 * owns the final answer and refuses a clash with its own message, which is what
 * catches two people adding "Nurse" at the same moment.
 */
export function buildRoleSchema(existingNames: string[]) {
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Role Name'))
      .max(ROLE_NAME_MAX_LENGTH, msg.maxLength('Role Name', ROLE_NAME_MAX_LENGTH))
      .refine((value) => !taken.has(value.toLowerCase()), msg.exists('Role Name')),
    // Required: it decides which permissions a new role starts with, so
    // leaving it blank would mean a role with no defensible starting point.
    type: z.string().trim().min(1, msg.select('Role Type')),
    description: z
      .string()
      .trim()
      .max(
        ROLE_DESCRIPTION_MAX_LENGTH,
        msg.maxLength('Description', ROLE_DESCRIPTION_MAX_LENGTH),
      ),
  });
}

export type RoleFormValues = z.infer<ReturnType<typeof buildRoleSchema>>;
