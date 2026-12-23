import { useRef, useState } from 'react';
import { Box, Dialog, IconButton, Typography, useMediaQuery, useTheme } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import RemoveIcon from '@mui/icons-material/Remove';
import { CustomButton, CustomSelect } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { pagesToPdf, printPdfBlob } from '../../../../lib/print-to-pdf';
import { SAMPLE_DOCUMENTS } from '../../data/practice-data/practice-print-mock-data';
import type { PrintConfiguration } from '../../types';
import PrintSheetPreview from './print-sheet-preview';

export interface PrintPreviewDialogProps {
  /** The configuration to preview. `null` closes the dialog. */
  config: PrintConfiguration | null;
  onClose: () => void;
}

/** Zoom steps, in percent. Bounded so the sheet cannot vanish or overflow. */
const ZOOM_STEPS = [50, 75, 100, 125, 150, 200];

/** The default: the three documents a letterhead is most often judged over. */
const ALL_DOCUMENTS = 'all';

const DOCUMENT_OPTIONS = [
  { value: ALL_DOCUMENTS, label: 'First three' },
  ...SAMPLE_DOCUMENTS.map((entry) => ({ value: entry.id, label: entry.label })),
];

/**
 * Full-page preview of a letterhead, over more than one sample document.
 *
 * Several sheets rather than one: a header that sits correctly above a
 * prescription can still crowd a statement, and the whole point of previewing a
 * letterhead is seeing it over the documents it will actually head.
 */
export default function PrintPreviewDialog({ config, onClose }: PrintPreviewDialogProps) {
  const theme = useTheme();
  const isBelowSm = useMediaQuery(theme.breakpoints.down('sm'));
  const [zoomIndex, setZoomIndex] = useState(ZOOM_STEPS.indexOf(100));
  /* Actual size on a 390px screen is a sheet nobody can read, so a phone opens
   * fitted. Still a toggle — the zoom is why anybody opens this. */
  const [isFitWidth, setIsFitWidth] = useState(isBelowSm);
  const [documentId, setDocumentId] = useState(ALL_DOCUMENTS);

  const zoom = ZOOM_STEPS[zoomIndex];

  const sheets =
    documentId === ALL_DOCUMENTS
      ? SAMPLE_DOCUMENTS.slice(0, 3)
      : SAMPLE_DOCUMENTS.filter((entry) => entry.id === documentId);

  /*
   * Only the sheets reach the printer: they are rendered to a PDF and printed
   * from a hidden frame, so nothing else on screen — snackbars, the app behind
   * the dialog — can end up on paper the way it does with `window.print()`.
   */
  const { showError, snackbar } = useSnackbar();
  const sheetsRef = useRef<HTMLDivElement>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const print = async () => {
    if (!config || !sheetsRef.current) return;
    setIsPrinting(true);
    try {
      const pages = Array.from(sheetsRef.current.children) as HTMLElement[];
      printPdfBlob(await pagesToPdf(pages, config));
    } catch {
      showError('Could not prepare the print. Try again.');
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Dialog
      open={config !== null}
      maxWidth="md"
      fullWidth
      // A modal with margins around an already-small sheet wastes the only
      // screen that cannot spare it.
      fullScreen={isBelowSm}
      // Above the drawers, matching the convention the rest of settings uses —
      // a preview opened from inside a form must not render behind it.
      sx={{ zIndex: theme.zIndex.drawer + 300 }}
      slotProps={{
        paper: {
          sx: {
            borderRadius: isBelowSm ? 0 : '12px',
            height: isBelowSm ? '100%' : '90vh',
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      {snackbar}
      {config && (
        <>
          <Box
            data-no-print
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              px: { xs: 2, sm: 3 },
              py: 2,
              flexShrink: 0,
              borderBottom: `1px solid ${palette.divider}`,
            }}
          >
            {/* `minWidth: 0` and a single clamped line — a sixty-character
                configuration name otherwise pushes the close button off the
                right edge of a phone. */}
            <Typography
              sx={{
                minWidth: 0,
                fontSize: { xs: 16, sm: 18 },
                fontWeight: 600,
                color: palette.text.primary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {config.name}
              {!isBelowSm && ' — print preview'}
            </Typography>
            <IconButton
              onClick={onClose}
              size="small"
              aria-label="Close preview"
              sx={{ flexShrink: 0 }}
            >
              <CloseOutlinedIcon />
            </IconButton>
          </Box>

          {/* Toolbar */}
          <Box
            data-no-print
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: 1,
              rowGap: 1,
              px: { xs: 2, sm: 3 },
              py: 1.25,
              flexShrink: 0,
              borderBottom: `1px solid ${palette.divider}`,
            }}
          >
            <IconButton
              onClick={() => setZoomIndex((current) => Math.max(current - 1, 0))}
              disabled={zoomIndex === 0 || isFitWidth}
              size="small"
              aria-label="Zoom out"
              sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '6px' }}
            >
              <RemoveIcon sx={{ fontSize: 16 }} />
            </IconButton>

            <Typography
              sx={{
                minWidth: 46,
                textAlign: 'center',
                fontSize: 13,
                fontVariantNumeric: 'tabular-nums',
                color: isFitWidth ? palette.text.disabled : palette.text.primary,
              }}
            >
              {zoom}%
            </Typography>

            <IconButton
              onClick={() =>
                setZoomIndex((current) => Math.min(current + 1, ZOOM_STEPS.length - 1))
              }
              disabled={zoomIndex === ZOOM_STEPS.length - 1 || isFitWidth}
              size="small"
              aria-label="Zoom in"
              sx={{ border: `1px solid ${palette.neutral['10']}`, borderRadius: '6px' }}
            >
              <AddIcon sx={{ fontSize: 16 }} />
            </IconButton>

            <CustomButton
              variant="text"
              size="sm"
              onClick={() => setIsFitWidth((current) => !current)}
            >
              {isFitWidth ? 'Actual size' : 'Fit width'}
            </CustomButton>

            {/* Which documents the header sits over — the drawer's live preview
                offers the same choice, and the two should not disagree about
                what can be previewed. */}
            <Box sx={{ width: { xs: '100%', sm: 170 } }}>
              <CustomSelect
                name="preview-document"
                placeholder="Select"
                value={documentId}
                items={DOCUMENT_OPTIONS}
                onChange={(event) => setDocumentId(event.target.value)}
                bgWhite
                fontSize="13px"
                height={32}
              />
            </Box>

            {/* Its own full-width row on a phone: `ml: auto` alone would strand
                these two right-aligned on a line of their own. */}
            <Box
              sx={{
                display: 'flex',
                gap: 1,
                ml: { xs: 0, sm: 'auto' },
                width: { xs: '100%', sm: 'auto' },
                '& > *': { flex: { xs: '1 1 auto', sm: '0 0 auto' } },
              }}
            >
              <CustomButton
                variant="outline"
                size="sm"
                icon={<PrintOutlinedIcon sx={{ fontSize: 16 }} />}
                onClick={print}
                loading={isPrinting}
              >
                Print
              </CustomButton>
            </Box>
          </Box>

          {/* The sheets, on a grey ground so the paper edge is visible. */}
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              overflow: 'auto',
              p: { xs: 1.5, sm: 3 },
              backgroundColor: palette.neutral['05'],
            }}
          >
            <Box
              ref={sheetsRef}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
                mx: 'auto',
                width: isFitWidth ? '100%' : `${zoom}%`,
                maxWidth: isFitWidth ? '100%' : 'none',
                transition: 'width 150ms ease',
              }}
            >
              {sheets.map((document) => (
                <PrintSheetPreview key={document.id} config={config} document={document} asPage />
              ))}
            </Box>
          </Box>

          <Box
            data-no-print
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              px: { xs: 2, sm: 3 },
              py: 2,
              flexShrink: 0,
              borderTop: `1px solid ${palette.divider}`,
            }}
          >
            <CustomButton variant="outline" onClick={onClose}>
              Close
            </CustomButton>
          </Box>
        </>
      )}
    </Dialog>
  );
}
