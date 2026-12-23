import { z } from 'zod';
import { msg } from './field-schemas';

/**
 * Change Password — shared by the patient portal and the provider's My Profile.
 *
 * The confirm field is checked HERE and nowhere else: the API takes one new
 * password, because confirming a typo is a job for the form that collected it.
 */
export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, msg.required('Current Password')),
    new_password: z.string().min(8, msg.min('New Password', '8 characters')),
    confirm_password: z.string().min(1, msg.required('Confirm Password')),
  })
  .superRefine((values, ctx) => {
    if (values.new_password !== values.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirm_password'],
        message: msg.passwordsMismatch,
      });
    }
    if (values.current_password && values.current_password === values.new_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['new_password'],
        message: 'New Password must be different from Current Password.',
      });
    }
  });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
