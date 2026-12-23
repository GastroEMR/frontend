import { z } from 'zod';
import { msg, required, requiredEmail } from '../../../lib/field-schemas';

/**
 * Login form: email + password (+ remember-me as page state).
 *
 * The email format rule is enforced here because the request now goes to a real
 * endpoint — Dakota's serializer rejects a malformed address anyway, so failing
 * client-side saves a round trip.
 *
 * The set-password / OTP schemas were removed with their screens; Dakota
 * exposes no endpoints behind those flows.
 */
export const loginSchema = z.object({
  email: requiredEmail('Email Address'),
  password: required('Password'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

/**
 * Forgot password: the registered email address, nothing else.
 *
 * Unlike the old Amazing Grace flow this collects no Organization ID — Dakota
 * scopes the tenant via the `X-Tenant` header the transport layer already
 * sends, so the address is the only thing the user has to supply.
 */
export const forgotPasswordSchema = z.object({
  email: requiredEmail('Email Address'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

/**
 * What the backend's `AUTH_PASSWORD_VALIDATORS` chain requires, stated here so
 * the user is told before they submit rather than by a 400.
 *
 * Mirrored, not authoritative: the server checks the same four and also rejects
 * passwords on Django's common-password list, which cannot be checked
 * client-side. A rejection from the confirm endpoint still has to surface.
 */
const PASSWORD_RULES: [RegExp, string][] = [
  [/[A-Z]/, 'one capital letter'],
  [/[a-z]/, 'one lowercase letter'],
  [/[0-9]/, 'one number'],
  [/[^A-Za-z0-9]/, 'one symbol'],
];

/**
 * Reset password: the new password plus a confirmation.
 *
 * `uid` and `token` are NOT part of the form — they arrive in the emailed reset
 * link and are read from the URL by the page, so there is nothing for the user
 * to type and nothing to validate here.
 */
export const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, msg.min('New Password', '8 characters'))
      /*
       * One message naming everything still missing, like the server's. Told
       * "needs a number", someone adds one and is then told "needs a symbol" —
       * two rejections for one password is how a reset gets abandoned.
       */
      .superRefine((value, ctx) => {
        const missing = PASSWORD_RULES.filter(([pattern]) => !pattern.test(value)).map(
          ([, label]) => label,
        );
        if (missing.length === 0) return;

        const list =
          missing.length === 1
            ? missing[0]
            : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;
        ctx.addIssue({
          code: 'custom',
          message: `Password must contain at least ${list}.`,
        });
      }),
    confirmPassword: required('Confirm Password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: msg.passwordsMismatch,
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
