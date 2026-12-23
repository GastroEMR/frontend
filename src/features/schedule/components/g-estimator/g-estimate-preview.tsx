import { useCallback, useRef, useState } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import { CustomButton, DialogFooter, MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { downloadBlob } from '../../../../lib/download';
import { useObjectUrl, versionedPath } from '../../../../hooks/use-object-url';
import { elementToPdf, PAPER_INCHES, printPdfBlob } from '../../../../lib/print-to-pdf';
import type { GEstimate } from '../../../../sdk/schemas';
import { getSettingsPracticePrintConfigurationsLogoRetrieveUrl } from '../../../../sdk/settings-practice-print-configurations';
import { footerOf, marginInchesOf, useDefaultPrintConfiguration } from '../../../settings';
import GEstimatorSheet from './g-estimator-sheet';

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 2;
const ZOOM_STEP = 0.1;
const zoomBarSx = { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5, mb: 1 } as const;
const zoomValueSx = { minWidth: 44, textAlign: 'center', fontSize: 13, fontWeight: 600, color: palette.text.secondary } as const;

/** The estimate as it prints, with Download and Print Estimation — step 3 of the gEstimator, and the chart's saved-estimate view. */
export default function GEstimatePreview({ estimate, onBack, onClose, onError }: {
  estimate: GEstimate;
  /** Step 3 goes back to the rates; a saved estimate opened from the chart has no step to go back to. */
  onBack?: () => void;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const { config } = useDefaultPrintConfiguration();
  const logoPath = config?.logoUrl && config.layout !== 'text_only'
    ? versionedPath(getSettingsPracticePrintConfigurationsLogoRetrieveUrl(config.id), config.logoUrl)
    : null;
  const { url: logoUrl } = useObjectUrl(logoPath);
  const sheetRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  // The sheet is as wide as the paper (a landscape sheet is wider than the dialog): shown shrunk to fit, never scrolled.
  const [fit, setFit] = useState(1);
  // null = fitted to the dialog; a number is the reader's own zoom (the sheet then scrolls if it is wider).
  const [manual, setManual] = useState<number | null>(null);
  const scale = manual ?? fit;
  const zoomBy = (step: number) => setManual(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((scale + step) * 100) / 100)));
  const sheetPx = (config?.orientation === 'landscape' ? PAPER_INCHES[config?.paperSize ?? 'letter'].height : PAPER_INCHES[config?.paperSize ?? 'letter'].width) * 96;
  const watchWidth = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(() => setFit(Math.min(1, node.clientWidth / sheetPx)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [sheetPx]);
  const [busy, setBusy] = useState<'print' | 'download' | null>(null);
  const paper = PAPER_INCHES[config?.paperSize ?? 'letter'];
  const widthIn = config?.orientation === 'landscape' ? paper.height : paper.width;
  const title = `gEstimator - ${estimate.patient.name}`;

  const run = async (action: 'print' | 'download') => {
    if (!sheetRef.current) return;
    setBusy(action);
    // The PDF is cut from the sheet at its real size, so the on-screen shrink is lifted for the capture.
    const shrunk = fitRef.current;
    if (shrunk) shrunk.style.zoom = '1';
    try {
      const blob = await elementToPdf(sheetRef.current, {
        paperSize: config?.paperSize ?? 'letter',
        orientation: config?.orientation ?? 'portrait',
        verticalMarginIn: marginInchesOf(config) * 0.8,
        footer: footerOf(config),
        title,
      });
      if (action === 'print') printPdfBlob(blob, title);
      else downloadBlob(`${title}.pdf`, blob);
    } catch {
      onError(`The estimate could not be ${action === 'print' ? 'printed' : 'downloaded'}.`);
    } finally {
      if (shrunk) shrunk.style.zoom = String(scale);
      setBusy(null);
    }
  };

  return (
    <>
      <Box sx={zoomBarSx}>
        <Tooltip title="Zoom out"><span><IconButton size="small" aria-label="Zoom out" disabled={scale <= ZOOM_MIN} onClick={() => zoomBy(-ZOOM_STEP)}><ZoomOutIcon fontSize="small" /></IconButton></span></Tooltip>
        <Typography sx={zoomValueSx} aria-live="polite">{Math.round(scale * 100)}%</Typography>
        <Tooltip title="Zoom in"><span><IconButton size="small" aria-label="Zoom in" disabled={scale >= ZOOM_MAX} onClick={() => zoomBy(ZOOM_STEP)}><ZoomInIcon fontSize="small" /></IconButton></span></Tooltip>
        <Tooltip title="Fit to window"><span><IconButton size="small" aria-label="Fit to window" disabled={manual === null} onClick={() => setManual(null)}><FitScreenIcon fontSize="small" /></IconButton></span></Tooltip>
      </Box>
      <Box ref={watchWidth} sx={{ overflow: manual === null ? 'hidden' : 'auto', maxHeight: manual === null ? undefined : '62vh' }}>
        <Box ref={fitRef} sx={{ zoom: scale }}>
          <GEstimatorSheet ref={sheetRef} estimate={estimate} config={config} logoSrc={logoUrl} widthIn={widthIn} marginIn={marginInchesOf(config)} />
        </Box>
      </Box>
      <DialogFooter>
        {onBack && <CustomButton variant="outline" onClick={onBack}>Back</CustomButton>}
        <CustomButton variant="outline" onClick={onClose}>Close</CustomButton>
        <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} loading={busy === 'download'} disabled={busy === 'print'} onClick={() => run('download')}>Download</CustomButton>
        <CustomButton icon={<MaterialSymbol name="print" size={16} />} loading={busy === 'print'} disabled={busy === 'download'} onClick={() => run('print')}>Print Estimation</CustomButton>
      </DialogFooter>
    </>
  );
}
