import { palette } from '../../../../theme/palette';

/** One option chip: the same pill the visit note's code chips use, outlined until it is being edited. */
export const optionChipSx = (editing: boolean) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.25,
  pl: 1.25,
  pr: 0.5,
  py: 0.25,
  borderRadius: '6px',
  fontSize: 12.5,
  fontWeight: 500,
  lineHeight: 1.2,
  border: `1px solid ${editing ? palette.primary.main : palette.neutral['20']}`,
  backgroundColor: editing ? palette.secondary['10'] : palette.solid.white,
  color: palette.text.primary,
});

export const optionChipTextSx = {
  font: 'inherit',
  color: 'inherit',
  textAlign: 'left',
  maxWidth: 320,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
} as const;

export const optionChipRemoveSx = {
  p: 0.25,
  borderRadius: '4px',
  color: palette.text.secondary,
  '&:hover': { color: palette.negative.main },
} as const;

export const optionHintSx = { fontSize: 12, color: palette.text.secondary } as const;
