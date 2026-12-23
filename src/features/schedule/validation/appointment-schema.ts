import { z } from 'zod';
import { isHttpsUrl, msg, optionalDate, optionalTime, requiredSelect, text } from '../../../lib/field-schemas';

const TEXT_MAX = 2000;

/**
 * The booking form. One schema for both branches of the design's dialog: a
 * booking (date + slot) or, with "Add to wait list" ticked, a standing request
 * (a window + priority) — so the fields the two share are typed once.
 */
export const appointmentSchema = z
  .object({
    careType: z.enum(['clinical', 'procedure', 'infusion']),
    visitMode: z.enum(['in_person', 'telehealth']),
    /** Telehealth only: the provider's video call link. Its shape is checked here, only while the field
     *  shows; whether it is required depends on the resolved location (an ASC is always in person), so the
     *  modal asks for it on submit. */
    meetingLink: text('Meeting Link', 500),
    patient: requiredSelect('Patient'),
    appointmentType: z.string(),
    procedureTypes: z.array(z.string()),
    provider: z.string(),
    location: z.string(),
    roomNumber: text('Room Number', 60),
    /** Picked ICD rows, kept whole so the chips stay labelled after the search moves on. */
    indications: z.array(z.object({ key: z.string(), value: z.string(), chip: z.string().optional() })),
    reason: text('Reason', TEXT_MAX),
    notes: text('Notes', TEXT_MAX),
    date: optionalDate('Date'),
    slot: z.string(),
    /** Edit only: why the visit moves, asked once a new slot replaces its own (`'kept'`). */
    rescheduleReason: z.string(),
    rescheduleOther: z.string(),
    timezone: z.string(),
    toWaitlist: z.boolean(),
    waitFrom: optionalDate('Available From'),
    waitTo: optionalDate('Available Until'),
    waitStart: optionalTime('Earliest Time'),
    waitEnd: optionalTime('Latest Time'),
    priority: z.enum(['urgent', 'soon', 'routine']),
  })
  .superRefine((values, ctx) => {
    const telehealth = values.careType === 'clinical' && values.visitMode === 'telehealth' && !values.toWaitlist;
    if (telehealth && values.meetingLink && !isHttpsUrl(values.meetingLink)) {
      ctx.addIssue({ code: 'custom', path: ['meetingLink'], message: msg.invalid('Meeting Link') });
    }
    // Both branches file a type: a booking's slots and a wait-list entry's activity.
    if (values.careType === 'procedure') {
      if (values.procedureTypes.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['procedureTypes'], message: msg.selectOne });
      }
    } else if (!values.appointmentType) {
      ctx.addIssue({ code: 'custom', path: ['appointmentType'], message: msg.select('Activity') });
    }
    if (!values.provider) ctx.addIssue({ code: 'custom', path: ['provider'], message: msg.select('Provider') });
    if (values.toWaitlist) {
      if (!values.waitFrom) ctx.addIssue({ code: 'custom', path: ['waitFrom'], message: msg.required('Available From') });
      if (!values.waitTo) ctx.addIssue({ code: 'custom', path: ['waitTo'], message: msg.required('Available Until') });
      if (values.waitFrom && values.waitTo && values.waitTo < values.waitFrom) {
        ctx.addIssue({ code: 'custom', path: ['waitTo'], message: msg.after('Available Until', 'Available From') });
      }
      if (values.waitStart && values.waitEnd && values.waitEnd <= values.waitStart) {
        ctx.addIssue({ code: 'custom', path: ['waitEnd'], message: msg.after('Latest Time', 'Earliest Time') });
      }
      return;
    }
    if (!values.date) ctx.addIssue({ code: 'custom', path: ['date'], message: msg.select('Date') });
    if (!values.slot) ctx.addIssue({ code: 'custom', path: ['slot'], message: msg.select('Time') });
  });

export type AppointmentFormValues = z.infer<typeof appointmentSchema>;

export const EMPTY_APPOINTMENT_FORM: AppointmentFormValues = {
  careType: 'clinical',
  visitMode: 'in_person',
  meetingLink: '',
  patient: '',
  appointmentType: '',
  procedureTypes: [],
  provider: '',
  location: '',
  roomNumber: '',
  indications: [],
  reason: '',
  notes: '',
  date: '',
  slot: '',
  rescheduleReason: '',
  rescheduleOther: '',
  timezone: '',
  toWaitlist: false,
  waitFrom: '',
  waitTo: '',
  waitStart: '',
  waitEnd: '',
  priority: 'routine',
};
