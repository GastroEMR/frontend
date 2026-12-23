import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, CircularProgress, Skeleton, Typography } from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import { useBlobUrl } from '../../../hooks/use-object-url';
import { describeApiError } from '../../../lib/api-error';
import CustomButton from '../custom-buttons/custom-buttons';
import CustomDialog from '../custom-dialog/custom-dialog';
import { documentBlobQuery } from './document-blob';
import type { DocumentRow } from './document-row';
import { previewFallbackSx, previewFrameSx, previewLoadingSx, previewPairsSx, previewPdfFrameSx, previewTitleSx } from './document-styles';

// PDF.js is large: it loads the first time a PDF is previewed.
const PdfReader = lazy(() => import('../pdf-viewer/pdf-reader'));

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <span>{label}</span>
      <strong>{value}</strong>
    </Box>
  );
}

/**
 * The document itself, fetched through the API and rendered from an object URL.
 *
 * The file is never addressed by its bucket URL — that URL is public, so it
 * never reaches the browser. Its bytes come through the API (`documentBlobQuery`)
 * and are cached, so a reopen fetches nothing: an image is shown from an object
 * URL (revoked when the dialog closes), a PDF in the app's own reader.
 *
 * `contentUrl` is the caller's: the chart builds it with the patient's uuid,
 * the portal without one (its endpoints carry no identifier).
 */
export default function DocumentPreviewDialog({
  contentUrl,
  row,
  onClose,
  onDownload,
  downloading = false,
}: {
  contentUrl: string;
  row: DocumentRow;
  onClose: () => void;
  onDownload: () => void;
  downloading?: boolean;
}) {
  const isPdf = row.contentType === 'application/pdf';
  const isImage = row.contentType.startsWith('image/');

  // The reader needs the whole file: it draws every page itself, the same on every browser and phone.
  const { data: blob, error: problem } = useQuery(documentBlobQuery(contentUrl));
  // The blob stays cached across opens; only this object URL is per-dialog (an image's — the reader takes the blob).
  const objectUrl = useBlobUrl(isPdf ? undefined : blob) ?? undefined;
  const error = problem ? describeApiError(problem, 'Could not open this document.') : null;
  const loading = (
    <Box sx={previewLoadingSx} aria-label="Loading the document">
      <Skeleton variant="rectangular" width="100%" height="100%" />
      <CircularProgress size={28} />
    </Box>
  );

  return (
    <CustomDialog title={<Box component="span" sx={previewTitleSx} title={row.name}>{row.name}</Box>} open onClose={onClose} width="46rem">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <Box sx={isPdf ? previewPdfFrameSx : previewFrameSx}>
          {error ? (
            <Box sx={previewFallbackSx}>
              <DescriptionOutlinedIcon />
              <Typography>{error}</Typography>
            </Box>
          ) : !blob ? (
            loading
          ) : isPdf ? (
            <Suspense fallback={loading}>
              <PdfReader blob={blob} title={row.name} height="100%" thumbnails={false} />
            </Suspense>
          ) : isImage ? (
            objectUrl ? <Box component="img" src={objectUrl} alt={row.name} /> : loading
          ) : (
            <Box sx={previewFallbackSx}>
              <DescriptionOutlinedIcon />
              <Typography>This file type cannot be shown here. Download it to open it.</Typography>
            </Box>
          )}
        </Box>

        <Box sx={previewPairsSx}>
          <Pair label="Document Name" value={row.name} />
          <Pair label="Document Type" value={row.type} />
          <Pair label="Uploaded By" value={row.uploadedBy} />
          <Pair label="Uploaded Date" value={row.date} />
          {/* The type and size, not the filename — the name is the heading. */}
          <Pair label="File" value={`${row.formatLabel} · ${row.sizeLabel}`} />
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <CustomButton variant="outline" size="md" onClick={onClose}>
            Close
          </CustomButton>
          <CustomButton size="md" icon={<DownloadOutlinedIcon sx={{ fontSize: 16 }} />} loading={downloading} onClick={onDownload}>
            Download
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
