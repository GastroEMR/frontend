import { z } from 'zod';
import { msg, optionalDate } from '../../../../lib/field-schemas';

/** The values the Add Instrument drawer collects — status is not user-set on create. */
export interface AddInstrumentValues {
  name: string;
  dateInService: string;
  serialNumber: string;
  manufacturer: string;
  model: string;
}

export const INSTRUMENT_NAME_MAX_LENGTH = 80;
export const SERIAL_NUMBER_MAX_LENGTH = 40;

/**
 * Validation for the instrument create/edit form.
 *
 * Kept out of the drawer component so a component file only exports components
 * (the repo's fast-refresh lint rule), and so the rules read in one place.
 *
 * Built per call so the duplicate check closes over the current list. Serial
 * numbers are the one field that must be unique — two scopes can share a name
 * and a model, but a serial identifies a single physical instrument, and a
 * duplicate would make its repair history ambiguous.
 */
export const buildAddInstrumentSchema = (existingSerials: string[]) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, msg.required('Name'))
      .max(INSTRUMENT_NAME_MAX_LENGTH, msg.maxLength('Name', INSTRUMENT_NAME_MAX_LENGTH)),
    serialNumber: z
      .string()
      .trim()
      .pipe(
        z
          .string()
          .min(1, msg.required('Serial Number'))
          .max(SERIAL_NUMBER_MAX_LENGTH, msg.maxLength('Serial Number', SERIAL_NUMBER_MAX_LENGTH))
          .refine(
            (value) =>
              !existingSerials.some((serial) => serial.toLowerCase() === value.toLowerCase()),
            msg.exists('Serial Number'),
          ),
      ),
    // Optional throughout: older kit predates the records, and a scope's
    // manufacturer and model are on its label rather than always to hand.
    dateInService: optionalDate('Date in Service'),
    manufacturer: z.string().trim().max(60, msg.maxLength('Manufacturer', 60)),
    model: z.string().trim().max(60, msg.maxLength('Model', 60)),
  });
