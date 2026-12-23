import { palette } from '../../../theme/palette';

/** Same collapsible card as the visit's Insurance Eligibility, so the booking dialog reads as one family. */
export const panelSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px !important',
  '&::before': { display: 'none' },
  overflow: 'hidden',
};
export const summarySx = { minHeight: 52, px: 2, '& .MuiAccordionSummary-content': { my: 1, alignItems: 'center', gap: 1.5, minWidth: 0 } };
export const detailsSx = { px: 2, pt: 0, pb: 2, display: 'flex', flexDirection: 'column', gap: 1.5 };
export const titleSx = { fontSize: 15, fontWeight: 600, color: palette.text.primary };
export const mutedSx = { fontSize: 13, color: palette.text.secondary };

/** The headline figure beside the title, so a closed panel still answers "what will it cost". */
export const headlineSx = {
  ml: 'auto', mr: 1, px: 1.25, py: 0.25, borderRadius: '999px', fontSize: 13, fontWeight: 700,
  color: palette.primary['80'], backgroundColor: palette.primary['00'], whiteSpace: 'nowrap',
};

/** Two tiles: what the patient pays (the answer) and what the insurance covers. */
export const heroSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.4fr 1fr' }, gap: 1.5 };
export const youPaySx = {
  display: 'flex', flexDirection: 'column', gap: 0.25, p: 2, borderRadius: '10px',
  color: palette.primary['90'], backgroundColor: palette.primary['00'], border: `1px solid ${palette.primary['10']}`,
};
export const insurerSx = {
  display: 'flex', flexDirection: 'column', gap: 0.25, p: 2, borderRadius: '10px',
  backgroundColor: palette.informative['01'], border: `1px solid ${palette.informative['30']}`, color: palette.informative['70'],
};
export const tileLabelSx = { fontSize: 12, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase', opacity: 0.85 };
export const youPayAmountSx = { fontSize: 30, lineHeight: 1.15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' };
export const insurerAmountSx = { fontSize: 22, lineHeight: 1.25, fontWeight: 700, fontVariantNumeric: 'tabular-nums' };

/** The share bar: patient part (green) against the insurance part, one glance at who carries the visit. */
export const barTrackSx = { display: 'flex', height: 8, borderRadius: '999px', overflow: 'hidden', backgroundColor: palette.neutral['10'] };
export const barPatientSx = (percent: number) => ({
  width: `${percent}%`, backgroundColor: palette.primary['50'], transition: 'width 240ms ease',
});
export const barInsurerSx = { flex: 1, backgroundColor: palette.informative['30'] };
export const barLegendSx = { display: 'flex', justifyContent: 'space-between', fontSize: 12, color: palette.text.secondary, mt: 0.5 };

/** How the patient's part is made up. */
export const breakdownSx = {
  display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 3, rowGap: 0.75, p: 1.5, borderRadius: '8px',
  backgroundColor: palette.secondary['00'], border: `1px solid ${palette.neutral['10']}`, fontSize: 13,
};
export const breakdownLabelSx = { color: palette.text.secondary };
export const breakdownValueSx = { color: palette.text.primary, fontVariantNumeric: 'tabular-nums', textAlign: 'right' };
export const breakdownTotalSx = {
  gridColumn: '1 / -1', height: '1px', backgroundColor: palette.neutral['10'], my: 0.25,
};

export const sourceSx = { display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', fontSize: 12, color: palette.text.secondary };
export const noticeSx = {
  display: 'flex', alignItems: 'flex-start', gap: 1, p: 1.5, borderRadius: '8px', fontSize: 13,
  color: palette.informative['70'], backgroundColor: palette.informative['01'],
};
export const warnSx = {
  display: 'flex', alignItems: 'flex-start', gap: 1, p: 1.5, borderRadius: '8px', fontSize: 13,
  color: palette.warning['70'], backgroundColor: palette.warning['01'],
};
export const errorSx = { fontSize: 13, color: palette.negative['70'] };
export const disclaimerSx = { fontSize: 11.5, color: palette.text.disabled, lineHeight: 1.4 };
