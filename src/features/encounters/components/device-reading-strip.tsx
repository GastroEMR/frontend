import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomInput, MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import type { DeviceReading } from '../data/device-readings-data';
import { readingValues, savedAlone } from '../hooks/use-device-reading';

/**
 * "From the device": a reading that arrived from the ASC vitals machine (pre-op vital signs) or the clinic scale
 * (weight). With staff, the nurse or MA correct the values if needed and press Confirm. Fully autonomous, it is saved
 * alone when the agent is sure which patient it belongs to. A design on one sample reading: no device is connected.
 */
export default function DeviceReadingStrip({ reading, patient, onConfirm }: {
  reading: DeviceReading;
  patient?: string;
  /** Takes the confirmed values by field key (the vitals form). Without it the strip only says it was saved. */
  onConfirm?: (values: Record<string, string>) => void;
}) {
  const alone = savedAlone(reading);
  const [values, setValues] = useState(() => readingValues(reading));
  const [confirmed, setConfirmed] = useState(false);
  const done = alone || confirmed;
  const what = reading.source === 'asc' ? 'Pre-op vital signs from the ASC vitals machine' : 'Weight from the scale';

  return (
    <Box component="section" aria-label="From the device" sx={{ display: 'grid', gap: 1, p: '10px 12px', mb: 1.5, borderRadius: '8px', backgroundColor: palette.informative['01'], fontSize: 13, color: palette.neutral['80'] }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <MaterialSymbol name="auto_awesome" size={16} />
        <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600 }}>From the device</Typography>
        <TonePill tone="neutral" label="Simulated" />
        <Box component="span" sx={{ ml: 'auto', color: palette.neutral['60'] }}>{reading.at}</Box>
      </Box>
      <span>{what}{patient ? `, for ${patient}` : ''}. {reading.device}.</span>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
        {reading.values.map(({ key, label, unit }) => (
          <Box key={key} sx={{ flex: '1 1 96px', maxWidth: 140 }}>
            <Box component="label" sx={{ display: 'block', mb: 0.25, fontSize: 12, color: palette.neutral['60'] }}>{label} ({unit})</Box>
            <CustomInput name={`device-${key}`} ariaLabel={`${label} from the device`} placeholder="" value={values[key]} bgWhite disableField={done} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
          </Box>
        ))}
        {done ? null : <CustomButton sx={buttonMd} onClick={() => { setConfirmed(true); onConfirm?.(values); }}>Confirm</CustomButton>}
      </Box>
      <span role="status">
        {alone ? 'Saved by the agent alone: it is sure which patient this reading belongs to.'
          : confirmed ? `Confirmed by you. ${onConfirm ? 'The value is in the form below.' : 'Saved in the patient\'s chart.'}`
            : 'A nurse or MA check the reading and the patient, correct a value if needed, then press Confirm. Nothing is saved before that.'}
      </span>
    </Box>
  );
}
