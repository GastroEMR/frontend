import type { CareTypeEnum } from '../../../sdk/schemas';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { CARE_TYPES } from '../constants/care-types';

/** What kind of visit this is, as a chip. */
export default function CareTypeChip({ careType }: { careType: CareTypeEnum }) {
  const { label, tone } = CARE_TYPES[careType];
  return <SettingsToneChip label={label} tone={tone} />;
}
