import { palette } from '../../../theme/palette';

export const customLabelStyles = {
  headerLabel: {
    // Bright label color per the design (Grey/10 #2B2B2B), not the faded secondary.
    color: palette.text.primary,
  },
  required: {
    color: palette.negative.main,
    marginLeft: "0.2rem",
  },
};
