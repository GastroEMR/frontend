import { useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { CheckboxGroupField, CustomButton, CustomCheckbox, CustomLabel, CustomSelect, CustomTextArea, MaterialSymbol } from '../../../../components/common';
import type { RecallUnitEnum } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { recallChoices, type IdOption } from '../../constants/report';
import { CHECKS_COLUMN } from '../styles';
import { helperSx } from './report-form-styles';

export interface RecommendationValues {
  recommendations: string[];
  recall_interval: number | null;
  recall_unit: RecallUnitEnum;
  custom_recommendations: string[];
}

interface ReportRecommendationsProps {
  value: RecommendationValues;
  options: IdOption[];
  readOnly: boolean;
  /** A change saved straight away (a tick, a pick, an added line). */
  onCommit: (patch: Partial<RecommendationValues>) => void;
}

/** The server's limits (`report.MAX_CUSTOM_RECOMMENDATION`, `MAX_CUSTOM_RECOMMENDATIONS`). */
const MAX_CUSTOM = 200;
const MAX_CUSTOM_LINES = 20;

/** Recommendations (reference): the standing ticks, the "Repeat procedure in" tick with its interval dropdown (change request #26), and custom lines. */
export default function ReportRecommendations({ value, options, readOnly, onCommit }: ReportRecommendationsProps) {
  const [custom, setCustom] = useState('');
  // Ticked with nothing picked yet: the dropdown opens, but nothing is filed until an interval is chosen.
  const [armed, setArmed] = useState(false);
  const repeat = armed || value.recall_interval != null;
  const recall = recallChoices(value.recall_interval, value.recall_unit);
  const recallKey = value.recall_interval == null ? '' : `${value.recall_interval} ${value.recall_unit}`;
  const full = value.custom_recommendations.length >= MAX_CUSTOM_LINES;
  const addCustom = () => {
    const line = custom.trim();
    if (!line || full) return;
    onCommit({ custom_recommendations: [...value.custom_recommendations, line] });
    setCustom('');
  };

  return (
    <Box>
      <CustomLabel label="Recommendations" />
      <CheckboxGroupField value={value.recommendations} disabled={readOnly} aria-label="Recommendations" options={options.map((r) => ({ code: r.id, label: r.label }))} onChange={(v) => onCommit({ recommendations: v })} minColumn={CHECKS_COLUMN} />
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, flexWrap: 'wrap', mt: 1.5 }}>
        <Box sx={{ minHeight: 40, display: 'flex', alignItems: 'center' }}>
          <CustomCheckbox label="Repeat procedure in" size="sm" checked={repeat} disabled={readOnly}
            onChange={(on) => { setArmed(on); if (!on && value.recall_interval != null) onCommit({ recall_interval: null, recall_unit: 'years' }); }} />
        </Box>
        <Box sx={{ width: 240 }}>
          <CustomSelect name="recall" placeholder="Select" value={recallKey} isDisabled={readOnly || !repeat} bgWhite ariaLabel="Repeat procedure in"
            items={recall.map((c) => ({ value: c.key, label: c.label }))}
            onChange={(e) => {
              const picked = recall.find((c) => c.key === e.target.value);
              if (picked) onCommit({ recall_interval: picked.interval, recall_unit: picked.unit });
            }} />
        </Box>
      </Box>

      <Box sx={{ mt: 2, pt: 1.5, borderTop: `1px solid ${palette.neutral['10']}` }}>
        <CustomLabel label="Custom Recommendations" />
        {value.custom_recommendations.length > 0 && (
          <Box component="ul" sx={{ m: 0, mb: 1, pl: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {value.custom_recommendations.map((line, i) => (
              <Box component="li" key={`${i}-${line}`} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: 14, color: palette.text.primary }}>
                <Box sx={{ flex: 1, minWidth: 0, pt: 0.5, overflowWrap: 'anywhere' }}>• {line}</Box>
                {!readOnly && (
                  <IconButton size="small" aria-label="Remove recommendation" onClick={() => onCommit({ custom_recommendations: value.custom_recommendations.filter((_, j) => j !== i) })}>
                    <MaterialSymbol name="delete" size={18} />
                  </IconButton>
                )}
              </Box>
            ))}
          </Box>
        )}
        {!readOnly && (
          <>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
              <Box sx={{ flex: 1 }}>
                <CustomTextArea disableResize name="custom_recommendation" placeholder={`Enter custom recommendation (max ${MAX_CUSTOM} chars)...`} value={custom} minRow={2} isDisabled={full} ariaLabel="Custom recommendation" onChange={(e) => setCustom(e.target.value.slice(0, MAX_CUSTOM))} />
              </Box>
              <CustomButton variant="outline" disabled={!custom.trim() || full} onClick={addCustom}>Add</CustomButton>
            </Box>
            <Typography sx={{ ...helperSx, mt: 0.5 }}>
              {full ? `${MAX_CUSTOM_LINES} custom recommendations is the most a report holds.` : `${custom.length}/${MAX_CUSTOM}`}
            </Typography>
          </>
        )}
        {readOnly && value.custom_recommendations.length === 0 && <Typography sx={helperSx}>None.</Typography>}
      </Box>
    </Box>
  );
}
