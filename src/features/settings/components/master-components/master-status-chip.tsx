import type { ImportStatusEnum } from '../../../../sdk/schemas';
import type { RecordStatus } from '../../types';
import SettingsToneChip, { type ChipTone } from '../settings-tone-chip';

/**
 * Every state the master lists can show in a status cell: a record's lifecycle,
 * and an import's outcome — the latter spelled the way the API sends it.
 */
export type MasterChipStatus = RecordStatus | ImportStatusEnum;

export interface StatusChipProps {
  status: MasterChipStatus;
}

const META: Record<MasterChipStatus, { label: string; tone: ChipTone }> = {
  active: { label: 'Active', tone: 'positive' },
  inactive: { label: 'Inactive', tone: 'negative' },
  PASS: { label: 'Pass', tone: 'positive' },
  // Amber: some rows landed, some were skipped — neither a pass nor a fail.
  PARTIAL: { label: 'Partially Imported', tone: 'warning' },
  FAIL: { label: 'Fail', tone: 'negative' },
  // Amber, not green or red: an import still being read has no outcome yet,
  // and showing one either way would be a lie the user acts on.
  PROCESSING: { label: 'Processing', tone: 'warning' },
};

/** Status pill for the master lists — record lifecycle and import outcome. */
export default function StatusChip({ status }: StatusChipProps) {
  return <SettingsToneChip {...META[status]} />;
}
