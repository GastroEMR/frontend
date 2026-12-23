import dayjs, { type Dayjs } from '../../../lib/dayjs';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import DateTimeField from '../date-time-field/date-time-field';

type DateTimeProps = React.ComponentProps<typeof DateTimeField>;

interface RHFDateTimePickerProps<T extends FieldValues>
  extends Omit<DateTimeProps, 'value' | 'onChange' | 'hasError' | 'errorMessage'> {
  name: Path<T>;
  control: Control<T>;
}

export function RHFDateTimePicker<T extends FieldValues>({
  name,
  control,
  ...rest
}: RHFDateTimePickerProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <DateTimeField
          {...rest}
          value={field.value ? dayjs(field.value as string) : null}
          // Unlike the date-only wrapper, the API field here *is* a datetime,
          // so a full UTC instant is exactly what the server wants.
          onChange={(value: Dayjs | null) =>
            field.onChange(value && value.isValid() ? value.toISOString() : '')
          }
          hasError={!!fieldState.error}
          errorMessage={fieldState.error?.message}
        />
      )}
    />
  );
}
