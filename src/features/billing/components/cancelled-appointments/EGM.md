# billing/components/cancelled-appointments

Worklist of cancelled appointments eligible for a cancellation invoice or write-off. Verify: `npm test`.

## Interface

- [cancelled-appointments.tsx:CancelledAppointments] tab component (uses [../../hooks/use-cancelled-appointments.ts:useCancelledAppointments]).
- [cancelled-appointments-data.ts:cancelledStatus], [cancelled-appointments-data.ts:canInvoice], [cancelled-appointments-data.ts:canWriteOff].

## Invariants

- Invoice / write-off availability is decided only by `canInvoice` / `canWriteOff`.

## Side Effects

- None directly.
