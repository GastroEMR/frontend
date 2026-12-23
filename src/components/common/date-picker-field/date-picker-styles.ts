import type { Theme } from '@mui/material';
/**
 * Shared picker chrome for `DatePickerField` and `DateTimeField`.
 *
 * Both wrap an MUI desktop picker and have to make it look like `CustomInput`;
 * this is that ~120 lines of `sx`, in one place, so the two cannot drift.
 */
import { PLACEHOLDER_FONT_SIZE } from '../../../theme';
import { palette } from '../../../theme/palette';
import { errorStyle } from '../custom-input/custom-input-styles';

/** The popup surface: opaque, above dialogs, and scaled to compact form text. */
export const pickerPopperSx = {
  // The theme's popup layer (1500) rather than the number: a full-screen surface above it (the
  // kiosk interview form) raises `zIndex.modal` for its contents, and the calendar must follow.
  zIndex: (theme: Theme) => theme.zIndex.modal,
  // Opaque calendar surface — without this the popup renders
  // transparent and the fields behind it bleed through.
  '& .MuiPaper-root': {
    backgroundColor: palette.solid.white,
    boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.15)',
  },
  // Scale down calendar text to match compact form styling
  '& .MuiPickersCalendarHeader-label': { fontSize: '14px' },
  // MUI's fixed view height is kept on purpose: sized to its content, the popup
  // grew and shrank between the year, month and day views, the popper re-placed
  // it (flipped above/below, shifted sideways) mid-pick, and the next click landed
  // outside it — read as a click-away, which closed the calendar unpicked.
  '& .MuiDayCalendar-weekDayLabel': { fontSize: '12px' },
  '& .MuiPickersDay-root': { fontSize: '13px' },
  '& .MuiPickersYear-yearButton': { fontSize: '13px' },
};

/** Same popup, plus the time column a date-*time* picker adds beside the calendar. */
export const pickerDateTimePopperSx = {
  ...pickerPopperSx,
  '& .MuiPickersLayout-contentWrapper': { alignItems: 'flex-start' },
  '& .MuiMultiSectionDigitalClock-root': {
    maxHeight: '272px',
    borderColor: palette.stroke['02'],
    '& .MuiMenuItem-root': { fontSize: '13px' },
  },
};

/** The field itself, matched to `CustomInput`'s border, height, ring and text. */
export const pickerFieldSx = (showError: boolean, fontSize: string) => {
  const shell = {
    borderRadius: '6px',
    backgroundColor: palette.solid.white, // White background
    border: showError
      ? `1px solid ${errorStyle.color}`
      : `1px solid ${palette.neutral['20'] as string}`, // Match custom input border
    borderWidth: '1px !important', // Keep border width constant
    boxShadow: 'none',
    outline: 'none',
    '&:hover': {
      borderColor: showError ? errorStyle.color : palette.neutral['10'], // Match custom input hover
      borderWidth: '1px !important',
    },
    '&.Mui-focused': {
      // Active-field affordance: primary border + soft ring
      // (matches CustomInput's :focus-within treatment).
      borderColor: showError ? errorStyle.color : palette.primary.main,
      borderWidth: '1px !important',
      boxShadow: showError
        ? `0 0 0 3px ${palette.negative['01']}`
        : `0 0 0 3px ${palette.primary['00']}`,
      outline: 'none',
    },
    '& fieldset': {
      border: 'none !important', // Remove default fieldset border
      borderWidth: '0 !important',
    },
  };

  return {
    width: '100%',
    // Covers both picker generations: the legacy input, and the
    // sectioned field MUI renders for an editable date.
    '& .MuiPickersInputBase-root, & .MuiPickersSectionList-root': { fontSize },
    '& .MuiInputBase-input': {
      fontSize, // Match custom input font size (16px per custom-input-styles)
      padding: '8px 12px', // Match custom input padding
      borderRadius: '6px',
      color: palette.neutral['80'], // Match custom input text color
      backgroundColor: 'transparent',
      border: 'none',
      outline: 'none',
      '&::placeholder': {
        fontSize: PLACEHOLDER_FONT_SIZE,
        color: palette.neutral['40'],
        opacity: 1,
      },
      '&:focus': { outline: 'none' },
    },
    // The calendar icon already sits 12px in and carries its own 8px margin;
    // the text's own left padding on top of that read as a hole between them.
    '& .MuiInputBase-inputAdornedStart': { paddingLeft: 0 },
    '& .MuiOutlinedInput-root': {
      ...shell,
      minHeight: '40px', // Match custom input min height
      height: '44px', // = CustomInput's natural height (8px padding + 21px text + 2px borders)
    },
    '& .MuiPickersInputBase-root': {
      ...shell,
      fontSize: '16px', // Override default 24px to match CustomInput
      height: '45px !important',
      padding: '0px 12px', // Match custom input padding
    },
    '& .MuiOutlinedInput-root.Mui-error': {
      '& fieldset': { border: 'none !important', borderWidth: '0 !important' },
    },
    '& .MuiPickersInputBase-sectionContent': {
      fontSize: '16px', // Match custom input font size
      color: palette.neutral['80'],
    },
    '& .MuiPickersSectionList-sectionSeparator': {
      fontSize: '16px',
      color: palette.neutral['80'],
    },
    '& .MuiPickersInputBase-root.Mui-error': {
      '& fieldset': { border: 'none !important', borderWidth: '0 !important' },
    },
  };
};
