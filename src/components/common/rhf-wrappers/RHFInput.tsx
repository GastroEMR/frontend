import { type ChangeEvent } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import CustomInput from '../custom-input/custom-input';

type CustomInputProps = React.ComponentProps<typeof CustomInput>;

interface RHFInputProps<T extends FieldValues>
  extends Omit<CustomInputProps, 'value' | 'onChange' | 'hasError' | 'errorMessage' | 'name'> {
  name: Path<T>;
  control: Control<T>;
  /** Shown when the schema has no error of its own — a rule the form checks outside zod. */
  errorMessage?: string;
}

export function RHFInput<T extends FieldValues>({
  name,
  control,
  errorMessage,
  ...rest
}: RHFInputProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <CustomInput
          {...rest}
          name={name}
          value={field.value ?? ''}
          onChange={(e: ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
          onBlur={field.onBlur}
          hasError={!!(fieldState.error || errorMessage)}
          errorMessage={fieldState.error?.message ?? errorMessage}
        />
      )}
    />
  );
}
