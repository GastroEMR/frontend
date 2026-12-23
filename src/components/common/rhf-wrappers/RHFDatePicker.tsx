import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import dayjs, { type Dayjs } from '../../../lib/dayjs';
import DatePickerField from '../date-picker-field/date-picker-field';

type DatePickerProps = React.ComponentProps<typeof DatePickerField>;

interface RHFDatePickerProps<T extends FieldValues>
  extends Omit<DatePickerProps, 'value' | 'onChange' | 'hasError' | 'errorMessage'> {
  name: Path<T>;
  control: Control<T>;
}

export function RHFDatePicker<T extends FieldValues>({
  name,
  control,
  ...rest
}: RHFDatePickerProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <DatePickerField
          {...rest}
          value={field.value ? dayjs(field.value) : null}
          // A date picker has no time: store the plain date. `toISOString()`
          // produced a UTC datetime the API's DateFields reject, and one that
          // can land on the previous day for positive-offset timezones.
          onChange={(date: Dayjs | null) => field.onChange(date ? date.format('YYYY-MM-DD') : '')}
          // A typed date the picker refuses never reaches `onChange`, so the
          // form would keep (and submit) the previous value. Store a marker
          // every date rule rejects; a fix or a clear replaces it above.
          onError={(message) => { if (message) field.onChange('Invalid Date'); }}
          hasError={!!fieldState.error}
          errorMessage={fieldState.error?.message}
        />
      )}
    />
  );
}
