import { palette } from '../../../theme/palette';

/** Collapsible: closed it is one line (title + the last answer's chip), so a booking dialog stays short. */
export const panelSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px !important',
  '&::before': { display: 'none' },
};
export const summarySx = { minHeight: 52, px: 2, '& .MuiAccordionSummary-content': { my: 1, alignItems: 'center', gap: 1.5, minWidth: 0 } };
export const detailsSx = { px: 2, pt: 0, pb: 2 };
export const toolbarSx = { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap', mb: 1.5 };
/** "No secondary insurance on file" — a fact about the chart, not a failure. */
export const noticeSx = {
  display: 'flex', alignItems: 'center', gap: 1, p: 1.5, borderRadius: '8px', fontSize: 13,
  color: palette.informative['70'], backgroundColor: palette.informative['01'],
};
export const titleSx = { fontSize: 15, fontWeight: 600, color: palette.text.primary };
export const mutedSx = { fontSize: 13, color: palette.text.secondary };

/** "Eligibility Last Checked" — a small pale tile above the choice. */
export const lastCheckedSx = {
  display: 'inline-flex', flexDirection: 'column', gap: 0.25, px: 1.5, py: 1,
  borderRadius: '8px', backgroundColor: palette.informative['01'],
};
export const lastCheckedLabelSx = { fontSize: 12, color: palette.text.secondary };
export const lastCheckedValueSx = { fontSize: 14, fontWeight: 600, color: palette.text.primary };

export const choiceSx = { display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', mb: 1.5 };
export const choiceLabelSx = { fontSize: 13, color: palette.text.secondary };

export const policyHeaderSx = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 };
export const policyTitleSx = { display: 'flex', alignItems: 'center', gap: 1, fontSize: 14, fontWeight: 600, color: palette.text.primary };

/** The facts: label left, value right, on a pale card. */
export const factsSx = {
  display: 'grid', gridTemplateColumns: 'minmax(120px, auto) 1fr', columnGap: 3, rowGap: 1,
  p: 1.5, borderRadius: '8px', backgroundColor: palette.informative['01'], fontSize: 13,
};
export const factLabelSx = { color: palette.text.secondary };
export const factValueSx = { color: palette.text.primary, display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0, wordBreak: 'break-word' };
export const errorSx = { fontSize: 13, color: palette.negative['70'], mt: 1 };
