import { useMemo, useState } from 'react';
import { Box, Dialog, IconButton, Typography, useTheme } from '@mui/material';
import { CustomButton, CustomLabel, CustomSelect, MaterialSymbol } from '../../../components/common';
import { useSettingsPracticePrintConfigurationsList } from '../../../sdk/settings-practice-print-configurations';
import { palette } from '../../../theme/palette';
import { fromApiPrintConfiguration, usePrintPaper } from '../../settings';
import type { Recall } from '../types';
import RecallLetterSheet from './recall-letter-sheet';

export interface RecallLettersDialogProps {
  /** The recalls to letter; empty closes the dialog. */
  recalls: Recall[];
  onClose: () => void;
  /** Called after the print dialog returns; stamps the rows. */
  onPrinted: (recalls: Recall[]) => Promise<void>;
}

/**
 * W9.3: pick a letterhead, print one letter per recall from the browser, then
 * stamp the recalls. Reuses the settings print-preview mechanics (`#print-sheets`
 * scopes what reaches the printer; `@page` matches the configuration's paper).
 */
export default function RecallLettersDialog({ recalls, onClose, onPrinted }: RecallLettersDialogProps) {
  const theme = useTheme();
  const open = recalls.length > 0;
  const query = useSettingsPracticePrintConfigurationsList({ page_size: 200 }, { query: { enabled: open } });
  const configs = useMemo(() => (query.data?.data.results ?? []).map(fromApiPrintConfiguration), [query.data]);
  const [picked, setPicked] = useState('');
  const [busy, setBusy] = useState(false);
  const config = configs.find((c) => c.id === picked) ?? configs.find((c) => c.isDefault) ?? configs[0] ?? null;
  usePrintPaper(config);


  const print = async () => {
    window.print();
    setBusy(true);
    try { await onPrinted(recalls); onClose(); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} maxWidth="md" fullWidth sx={{ zIndex: theme.zIndex.drawer + 300 }}
      slotProps={{ paper: { sx: { borderRadius: '12px', height: '90vh', display: 'flex', flexDirection: 'column' } } }}>
      <Box data-no-print sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 2, borderBottom: `1px solid ${palette.divider}` }}>
        <Typography sx={{ flex: 1, fontSize: 18, fontWeight: 600 }}>
          {recalls.length === 1 ? 'Recall letter' : `Recall letters — ${recalls.length} patients`}
        </Typography>
        <IconButton size="small" aria-label="Close" onClick={onClose}><MaterialSymbol name="close" size={18} /></IconButton>
      </Box>
      <Box data-no-print sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, px: 3, py: 1.5, borderBottom: `1px solid ${palette.divider}` }}>
        <Box sx={{ width: 280 }}>
          <CustomLabel label="Print configuration" />
          <CustomSelect name="print-config" placeholder="Select" items={configs.map((c) => ({ value: c.id, label: c.isDefault ? `${c.name} (default)` : c.name }))} value={config?.id ?? ''} onChange={(e) => setPicked(e.target.value)} bgWhite />
        </Box>
        <Box sx={{ ml: 'auto' }}>
          <CustomButton icon={<MaterialSymbol name="print" size={16} />} loading={busy} disabled={!config} onClick={() => void print()}>
            Print &amp; mark sent
          </CustomButton>
        </Box>
      </Box>
      <Box id="print-sheets" sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 3, backgroundColor: palette.neutral['05'] }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mx: 'auto' }}>
          {config && recalls.map((recall) => <RecallLetterSheet key={recall.uuid} recall={recall} config={config} />)}
        </Box>
      </Box>
    </Dialog>
  );
}
