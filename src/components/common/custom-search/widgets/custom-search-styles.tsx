import { palette } from '../../../../theme/palette';

/*
 * No outer margin here on purpose. This used to carry `marginBottom: 20px`,
 * which made the wrapper 60px tall while the field itself was 40px — so in any
 * flex row the search sat visibly above whatever it was placed beside. Spacing
 * between the search and its neighbours belongs to the layout that owns them.
 */
export const btnContainer = {
  height: "40px",
  justifyContent: "space-between",
};

export const filterSearchBox = {
  gap: "10px",
  display: "flex",
};

export const btnStyle = {
  border: `0.8px solid ${palette.neutral['10'] as string}`,
  borderRadius: "10px",
  height: "40px",
};
