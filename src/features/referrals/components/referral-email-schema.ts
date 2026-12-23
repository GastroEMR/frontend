import { z } from 'zod';
import type { FileItem } from '../../../components/common/custom-fileupload/custom-fileupload';
import { isEmail, msg, text } from '../../../lib/field-schemas';

export const MAX_EMAIL_FILES = 10;
/** All attachments together — the API refuses more (Resend's own ceiling is 40 MB a message). */
export const MAX_EMAIL_ATTACHMENT_BYTES = 20 * 1024 * 1024;

/** "a@b.c, d@e.f; g@h.i" → the addresses — commas, semicolons or spaces between them. */
export const splitEmails = (value: string) => value.split(/[,;\s]+/).filter(Boolean);

/** A field holding one or more addresses; blank passes unless `required`. */
const emailList = (label: string, required: boolean) =>
  z
    .string()
    .trim()
    .refine((value) => !required || splitEmails(value).length > 0, msg.required(label))
    .refine((value) => splitEmails(value).every(isEmail), msg.invalid(label));

/** Forward an emailed referral: who to, a note above the quoted message, and whether its attachments go too. */
export const forwardEmailSchema = z.object({
  to: emailList('To', true),
  cc: emailList('Cc', false),
  subject: text('Subject', 255),
  note: text('Note', 5000),
  includeAttachments: z.boolean(),
});

export type ForwardEmailValues = z.infer<typeof forwardEmailSchema>;

/** Document Out → Send an Email. */
export const sendEmailSchema = z.object({
  to: emailList('To', true),
  cc: emailList('Cc', false),
  subject: text('Subject', 255),
  body: text('Message', 20000),
  files: z
    .array(z.custom<FileItem>())
    .max(MAX_EMAIL_FILES)
    .refine(
      (files) => files.reduce((sum, item) => sum + item.size, 0) <= MAX_EMAIL_ATTACHMENT_BYTES,
      msg.max('Attachments together', `${MAX_EMAIL_ATTACHMENT_BYTES / (1024 * 1024)} MB`),
    ),
});

export type SendEmailValues = z.infer<typeof sendEmailSchema>;

export const SEND_EMAIL_DEFAULTS: SendEmailValues = { to: '', cc: '', subject: '', body: '', files: [] };
