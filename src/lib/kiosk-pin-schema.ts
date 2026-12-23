import { z } from 'zod';
import { msg } from './field-schemas';

/** 0000 to 9999: exactly four digits, leading zeros included. */
export const KIOSK_PIN_RE = /^\d{4}$/;

const pin = (label: string) =>
  z.string().min(1, msg.required(label)).regex(KIOSK_PIN_RE, msg.invalid(label));

/** The PIN typed to leave kiosk mode. */
export const kioskExitSchema = z.object({ pin: pin('Kiosk PIN') });
export type KioskExitValues = z.infer<typeof kioskExitSchema>;

/** Change Kiosk PIN on My Profile: the account password, then the new PIN twice. */
export const changeKioskPinSchema = z
  .object({
    password: z.string().min(1, msg.required('Password')),
    new_pin: pin('New PIN'),
    confirm_pin: z.string().min(1, msg.required('Confirm PIN')),
  })
  .superRefine((values, ctx) => {
    if (values.new_pin !== values.confirm_pin) {
      ctx.addIssue({ code: 'custom', path: ['confirm_pin'], message: 'PINs do not match.' });
    }
  });
export type ChangeKioskPinValues = z.infer<typeof changeKioskPinSchema>;
