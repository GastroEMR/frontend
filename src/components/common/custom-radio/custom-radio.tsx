import React, { useId, useRef } from 'react';
import {
  RadioContainer,
  RadioDot,
  CustomFormControlLabel,
  SupportingTextContainer,
  RadioWithTextContainer,
} from './custom-radio-styles';

export interface CustomRadioProps {
  /**
   * Whether the radio button is checked
   */
  checked?: boolean;
  /**
   * Whether the radio button is disabled
   */
  disabled?: boolean;
  /**
   * Size variant of the radio button
   */
  size?: 'sm' | 'md';
  /**
   * Label text for the radio button
   */
  label?: string;
  /**
   * Supporting text below the label
   */
  supportingText?: string;
  /**
   * Whether to show only the radio button without text
   */
  showText?: boolean;
  /**
   * Value of the radio button
   */
  value?: string;
  /**
   * Name of the radio group
   */
  name?: string;
  /**
   * Callback fired when the radio button state changes
   */
  onChange?: (checked: boolean, value?: string) => void;
  /**
   * Additional CSS class name
   */
  className?: string;
  /**
   * Test ID for testing purposes
   */
  'data-testid'?: string;
}

export const CustomRadio: React.FC<CustomRadioProps> = ({
  checked = false,
  disabled = false,
  size = 'sm',
  label,
  supportingText,
  showText = true,
  value,
  name,
  onChange,
  className,
  'data-testid': testId,
}) => {
  const radioRef = useRef<HTMLDivElement>(null);
  // Unique per radio: a shared `undefined-label` id named every radio after the first one (KAN-2030).
  const labelId = `${useId()}-label`;

  const handleClick = () => {
    if (!disabled && onChange) {
      onChange(true, value);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      handleClick();
      return;
    }

    // Arrow keys move (and select) within the same named radio group,
    // mirroring native radio behavior. Requires a shared `name`.
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const backward = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    if ((forward || backward) && name && !disabled) {
      event.preventDefault();
      const group = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[role="radio"][data-radio-group="${CSS.escape(name)}"]`,
        ),
      ).filter((el) => el.getAttribute('aria-disabled') !== 'true');
      const index = group.indexOf(event.currentTarget as HTMLElement);
      if (index === -1 || group.length < 2) return;
      const next = group[(index + (forward ? 1 : -1) + group.length) % group.length];
      next.focus();
      next.click();
    }
  };

  // The control is a div, not an <input>, so the browser's native
  // label→control click forwarding does nothing — forward it ourselves.
  // Clicks on the control itself already ran handleClick and bubble up
  // here, so skip those to avoid firing twice.
  const handleLabelClick = (event: React.MouseEvent) => {
    if (radioRef.current?.contains(event.target as Node)) return;
    handleClick();
  };

  const radioElement = (
    <RadioContainer
      ref={radioRef}
      size={size}
      checked={checked}
      disabled={disabled}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={className}
      data-testid={testId}
      data-radio-group={name}
      tabIndex={disabled ? -1 : 0}
      role="radio"
      aria-checked={checked}
      aria-disabled={disabled}
      aria-labelledby={label ? labelId : undefined}
      aria-describedby={label && supportingText ? `${labelId}-text` : undefined}
    >
      <RadioDot
        size={size}
        checked={checked}
        disabled={disabled}
      />
    </RadioContainer>
  );

  // If showText is false, return only the radio button
  if (!showText) {
    return radioElement;
  }

  // If no label is provided, return only the radio button
  if (!label) {
    return radioElement;
  }

  // Return radio button with text
  return (
    <CustomFormControlLabel
      size={size}
      disabled={disabled}
      onClick={handleLabelClick}
      control={radioElement}
      label={
        <RadioWithTextContainer size={size}>
          <span id={labelId}>{label}</span>
          {supportingText && (
            <SupportingTextContainer id={`${labelId}-text`} size={size} disabled={disabled}>
              {supportingText}
            </SupportingTextContainer>
          )}
        </RadioWithTextContainer>
      }
    />
  );
};

export default CustomRadio;
