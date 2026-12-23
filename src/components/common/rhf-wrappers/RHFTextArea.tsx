import { type ChangeEvent } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import CustomTextArea from '../custom-text-area/custom-textarea';

type CustomTextAreaProps = React.ComponentProps<typeof CustomTextArea>;

interface RHFTextAreaProps<T extends FieldValues>
  extends Omit<CustomTextAreaProps, 'value' | 'onChange' | 'hasError' | 'errorMessage' | 'name'> {
  name: Path<T>;
  control: Control<T>;
}

export function RHFTextArea<T extends FieldValues>({
  name,
  control,
  ...rest
}: RHFTextAreaProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <CustomTextArea
          {...rest}
          name={name}
          value={field.value ?? ''}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => field.onChange(e.target.value)}
          hasError={!!fieldState.error}
          errorMessage={fieldState.error?.message}
        />
      )}
    />
  );
}
