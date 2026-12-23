import CustomDialog from '../custom-dialog/custom-dialog';
import PdfReader from './pdf-reader';

/** The reader in a dialog: where every View PDF opens (`PdfViewerHost`). */
export default function PdfViewerDialog({ blob, title, onClose }: { blob: Blob; title: string; onClose: () => void }) {
  return (
    <CustomDialog open title={title} onClose={onClose} closeOnEscape width={{ xs: '100%', md: '64rem' }} overFlow="hidden">
      <PdfReader blob={blob} title={title} />
    </CustomDialog>
  );
}
