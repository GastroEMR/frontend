import { Box } from '@mui/material';
import { MaterialSymbol, type DataTableColumn } from '../../../../components/common';
import { formatMoney } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { LinkText } from '../billing-cells';
import { DASH, numericCellSx } from '../billing-format';
import type { ArRow } from './ar-management-data';

/** id, name, the five aged columns, total — one shape for patients, payers and a drilled-in account. */
export function ageingColumns(opts: { idLabel: string; nameLabel: string; bucketLabels: string[]; avatar: boolean; onOpen?: (row: ArRow) => void }): DataTableColumn<ArRow>[] {
  return [
    { id: 'id', label: opts.idLabel, width: 130, render: (r) => r.accountId },
    {
      id: 'name', label: opts.nameLabel, width: 300,
      render: (r) => {
        if (r.id === 'total') return <Box sx={{ textAlign: 'right', pr: 2 }}>Total</Box>;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            {opts.avatar && <MaterialSymbol name="person" size={18} color={palette.primary.main} />}
            {opts.onOpen ? <LinkText onClick={() => opts.onOpen!(r)}>{r.name}</LinkText> : r.name}
          </Box>
        );
      },
    },
    ...opts.bucketLabels.map((label, i): DataTableColumn<ArRow> => ({
      id: `b${i}`, label, width: 140, align: 'right', cellSx: numericCellSx,
      render: (r) => (r.buckets[i] > 0 ? formatMoney(r.buckets[i], { symbol: true }) : DASH),
    })),
    { id: 'total', label: 'Total', width: 150, align: 'right', cellSx: { ...numericCellSx, fontWeight: 600 }, render: (r) => formatMoney(r.total, { symbol: true }) },
  ];
}
