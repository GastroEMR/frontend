import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { BBPS_TYPE, QUALITY_TYPE, bbpsTotal, type ReportOptions } from '../../constants/report';
import { twoColSx } from './report-form-styles';
import ReportSelect from './report-select';

export interface PrepValues { prep_type: string; prep_quality: string; bbps: Record<string, number> }

interface ReportPrepProps {
  value: PrepValues;
  options: Pick<ReportOptions, 'prep_types' | 'prep_quality' | 'bbps_segments' | 'bbps_scores'>;
  readOnly: boolean;
  onCommit: (patch: Partial<PrepValues>) => void;
}

/**
 * Bowel preparation (colonoscopy): the assessment type decides what follows — Quality Assessment is one
 * grade; the Boston Bowel Prep Scale scores the right, transverse and left colon 0–3 each, out of 9.
 */
export default function ReportPrep({ value, options, readOnly, onCommit }: ReportPrepProps) {
  const total = bbpsTotal(value.bbps);
  const scores = options.bbps_scores.map((s) => ({ value: String(s.value), label: s.label }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={twoColSx}>
        {/* Switching type clears the other type's answers, so the report never carries both. */}
        <ReportSelect name="prep_type" label="Bowel Preparation Assessment Type" placeholder="Select" value={value.prep_type} items={options.prep_types} disabled={readOnly}
          onPick={(v) => onCommit({ prep_type: v, prep_quality: '', bbps: {} })} />
        {value.prep_type === QUALITY_TYPE && (
          <ReportSelect name="prep_quality" label="Bowel Preparation Quality" placeholder="Select" value={value.prep_quality} items={options.prep_quality} disabled={readOnly}
            onPick={(v) => onCommit({ prep_quality: v })} />
        )}
      </Box>
      {value.prep_type === BBPS_TYPE && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {options.bbps_segments.map((s) => (
            <ReportSelect key={s.key} name={`bbps-${s.key}`} label={s.label} placeholder="Select" value={value.bbps[s.key] == null ? '' : String(value.bbps[s.key])} items={scores} disabled={readOnly}
              onPick={(v) => onCommit({ bbps: { ...value.bbps, [s.key]: Number(v) } })} />
          ))}
          <Box sx={{ p: 1.5, borderRadius: '8px', backgroundColor: palette.informative['05'], border: `1px solid ${palette.informative['30']}` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>Total BBPS Score: {total}/9</Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
}
