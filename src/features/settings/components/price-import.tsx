import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomInput, MaterialSymbol } from '../../../components/common';
import dayjs from '../../../lib/dayjs';
import { TIME_FORMAT } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import { TonePill } from '../../referrals/components/referral-badges';
import { buttonMd } from '../../referrals/components/referral-control-styles';
import { SAMPLE_IMPORT } from '../data/estimate-rules';
import { importProblems } from '../hooks/use-estimate-rules';

const quietSx = { fontSize: 13, color: palette.neutral['60'] };
const gridSx = { display: 'grid', gridTemplateColumns: '120px 120px minmax(0, 1fr)', gap: '8px 12px', alignItems: 'center', fontSize: 14, color: palette.neutral['80'] };

/**
 * A price list read from a scan, shown as read before it is used. A row the reader could not make sense of is marked,
 * and a person from billing corrects it here. Nothing prices an estimate until every row is right and they confirm.
 */
export default function PriceImport() {
  const [rows, setRows] = useState(SAMPLE_IMPORT.rows);
  const [confirmedAt, setConfirmedAt] = useState('');
  const problems = importProblems(rows);
  const open = Object.keys(problems).length;
  const change = (id: string, part: { code?: string; price?: string }) => { setConfirmedAt(''); setRows(rows.map((row) => (row.id === id ? { ...row, ...part } : row))); };

  return (
    <>
      <Typography sx={{ fontSize: 14, color: palette.neutral['80'] }}><strong>{SAMPLE_IMPORT.file}</strong> · {rows.length} rows read</Typography>
      <Box sx={gridSx}>
        <Box sx={{ fontWeight: 600 }}>Code as read</Box><Box sx={{ fontWeight: 600 }}>Price as read ($)</Box><Box sx={{ fontWeight: 600 }}>Check</Box>
        {rows.map((row) => (
          <Box key={row.id} sx={{ display: 'contents' }}>
            <CustomInput name={`import-code-${row.id}`} placeholder="CPT code" ariaLabel={`Code of row ${row.id}`} value={row.code} bgWhite maxLength={5} hasError={Boolean(problems[row.id]?.includes('code'))} onChange={(event) => change(row.id, { code: event.target.value })} />
            <CustomInput name={`import-price-${row.id}`} placeholder="Price" ariaLabel={`Price of row ${row.id}`} value={row.price} bgWhite hasError={Boolean(problems[row.id]?.includes('price'))} onChange={(event) => change(row.id, { price: event.target.value })} />
            <Box>{problems[row.id] ? <TonePill tone="critical" label={problems[row.id]} /> : <TonePill tone="success" label="Read" />}</Box>
          </Box>
        ))}
      </Box>
      {confirmedAt ? (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 14, color: palette.positive['70'] }}>
          <MaterialSymbol name="check_circle" size={16} />Confirmed by you at {confirmedAt}. New estimates use this list. The scan, your name and the time are kept.
        </Box>
      ) : (
        <Typography sx={quietSx}>
          {open ? `${open} ${open === 1 ? 'row needs' : 'rows need'} a correction. ` : 'Every row is readable. '}Not in use yet: estimates still price with {SAMPLE_IMPORT.inUse}.
        </Typography>
      )}
      <div><CustomButton variant="outline" sx={buttonMd} disabled={open > 0 || Boolean(confirmedAt)} onClick={() => setConfirmedAt(dayjs().format(TIME_FORMAT))}>Confirm and use this list</CustomButton></div>
      <Typography sx={quietSx}>Only billing roles open the price list. Prices never go into logs, messages to patients or a general AI service.</Typography>
    </>
  );
}
