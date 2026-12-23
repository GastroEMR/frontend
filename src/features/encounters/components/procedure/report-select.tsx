import { Box } from '@mui/material';
import { CustomLabel, CustomSelect } from '../../../../components/common';
import SelectWithOther from '../select-with-other';

type Item = string | { value: string; label: string };

/** The report's lists end in "Other" when a typed answer is allowed (the server's `report.DETAIL_OTHER`). */
const OTHER = 'Other';

/**
 * One labelled select on the report (prep, BBPS, details, blood loss) — plain strings or value/label pairs.
 * `other`: picking "Other" opens a box whose typed text is saved as the answer once the box is left.
 */
export default function ReportSelect({ name, label, placeholder, value, items, disabled, other, onPick }: {
  name: string; label: string; placeholder: string; value: string; items: Item[]; disabled: boolean; other?: boolean; onPick: (value: string) => void;
}) {
  const options = items.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  return (
    <Box>
      <CustomLabel label={label} />
      {other ? (
        <SelectWithOther
          name={name} value={value} items={options} other={OTHER} placeholder={placeholder} typedPlaceholder={`Specify other ${label.toLowerCase()}`}
          disabled={disabled} ariaLabel={label} commitTyped="blur" onChange={onPick} maxLength={200} searchable={options.length > 8}
        />
      ) : (
        <CustomSelect name={name} placeholder={placeholder} value={value} isDisabled={disabled} bgWhite ariaLabel={label} onChange={(e) => onPick(e.target.value)} items={options}
          // A list that already offers "None" (Blood Loss) needs no second, clearing "None" row.
          enableDeselect={!options.some((o) => o.label === 'None')} />
      )}
    </Box>
  );
}
