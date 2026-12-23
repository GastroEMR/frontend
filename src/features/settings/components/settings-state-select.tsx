import type { Control, FieldValues, Path } from 'react-hook-form';
import { RHFSelect } from '../../../components/common/rhf-wrappers';
import { US_STATE_OPTIONS } from '../constants/practice-constants/practice-constants';

/**
 * The State box, for every address typed in Settings.
 *
 * Five forms — practice profile, locations, providers, clinicians, pharmacies
 * — write into the one shared Address table, so they offer one list and spell
 * a state one way. Searchable is part of the control rather than a prop four
 * of them can forget: fifty-one entries is a list to type into, not scroll.
 */
export default function SettingsStateSelect<T extends FieldValues>({
  name,
  control,
  isDisabled,
  required,
}: {
  name: Path<T>;
  control: Control<T>;
  isDisabled?: boolean;
  /** A required State has no "None" row to clear it with. */
  required?: boolean;
}) {
  return (
    <RHFSelect<T>
      name={name}
      control={control}
      placeholder="Select"
      items={US_STATE_OPTIONS}
      searchable
      searchPlaceholder="Search states..."
      isDisabled={isDisabled}
      enableDeselect={!required}
      bgWhite
      fontSize="14px"
    />
  );
}
