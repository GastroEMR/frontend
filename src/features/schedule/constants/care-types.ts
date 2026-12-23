import type { CareTypeEnum } from '../../../sdk/schemas';
import type { ChipTone } from '../../settings/components/settings-tone-chip';

/** Label and tone per care type — the list, the details dialog and the form read this one table. */
export const CARE_TYPES: Record<CareTypeEnum, { label: string; tone: ChipTone }> = {
  clinical: { label: 'Clinical', tone: 'info' },
  procedure: { label: 'Procedure', tone: 'brand' },
  infusion: { label: 'Infusion', tone: 'yellow' },
};
