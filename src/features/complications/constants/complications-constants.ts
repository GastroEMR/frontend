import { formatDate } from '../../../lib/formatters';
import type { ChipTone } from '../../settings/components/settings-tone-chip';
import type { ComplicationTypeEnum, SeverityEnum } from '../../../sdk/schemas';
import type { ComplicationFilters } from '../types';

/** Every type wears the design's amber badge; the severity chip carries the weight. */
export const COMPLICATION_TYPE_META: Record<ComplicationTypeEnum, { label: string; tone: ChipTone }> = {
  bleeding: { label: 'Bleeding', tone: 'warning' },
  perforation: { label: 'Perforation', tone: 'warning' },
  infection: { label: 'Infection', tone: 'warning' },
  sedation_reaction: { label: 'Adverse Reaction to Sedation', tone: 'warning' },
  cardiopulmonary: { label: 'Cardiopulmonary Event', tone: 'warning' },
  hospital_admission: { label: 'Hospital Admission', tone: 'warning' },
  mortality: { label: 'Mortality', tone: 'warning' },
  other: { label: 'Other', tone: 'warning' },
};

export const SEVERITY_META: Record<SeverityEnum, { label: string; tone: ChipTone }> = {
  mild: { label: 'Mild', tone: 'success' },
  moderate: { label: 'Moderate', tone: 'warning' },
  severe: { label: 'Severe', tone: 'critical' },
};

export const EMPTY_COMPLICATION_FILTERS: ComplicationFilters = { from: '', to: '', types: [], physicians: [] };

export const activeComplicationFilterCount = (f: ComplicationFilters): number =>
  Number(Boolean(f.from)) + Number(Boolean(f.to)) + f.types.length + f.physicians.length;

/** The app's one date format (KAN-2106), on the log and the report alike. */
export const formatOccurredOn = (iso: string): string => formatDate(iso);

/** The API's `max_page_size`, and so the most one print can hold. */
export const PRINT_ROW_CAP = 200;
