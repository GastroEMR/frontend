# schedule/validation

## Overview
Zod schemas and form value types for scheduling forms.

## Interface
- [appointment-schema.ts:appointmentSchema, AppointmentFormValues, EMPTY_APPOINTMENT_FORM]
- [check-in-schema.ts:checkInSchema, CheckInValues, emptyCheckIn]
- [instant-appointment-schema.ts:instantAppointmentSchema]; [vitals-schema.ts:vitalsSchema]; [waitlist-schema.ts:waitlistSchema]

## Invariants
- Schemas are pure; form defaults are exported alongside each schema.

## Side Effects
- None

## Verification
- Run: `npm test`
