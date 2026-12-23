import { z } from 'zod';
import { optionalPhone, text } from '../../../lib/field-schemas';

/**
 * The desk's check-in answers. Only shapes are checked here — a draft may leave
 * anything blank; Complete Check-In's step rule is `outstandingSections`. `''` means "not recorded", which is not "no".
 */
export const checkInSchema = z.object({
  arrival_mode: z.string(),
  discharge_arrangement: z.string(),
  driver_name: text('Driver Name', 150),
  driver_phone: optionalPhone('Driver Phone'),
  has_directives: z.string(),
  directives_on_file: z.string(),
  directives_offered: z.string(),
  directives_outcome: z.string(),
  notes: text('Check-in Notes', 2000),
});

export type CheckInValues = z.infer<typeof checkInSchema>;

export const emptyCheckIn: CheckInValues = {
  arrival_mode: '',
  discharge_arrangement: '',
  driver_name: '',
  driver_phone: '',
  has_directives: '',
  directives_on_file: '',
  directives_offered: '',
  directives_outcome: '',
  notes: '',
};
