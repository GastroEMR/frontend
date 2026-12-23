import { useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CardSkeleton, CustomButton, CustomDialog, MaterialSymbol } from '../../../../../components/common';
import { downloadBlob } from '../../../../../lib/download';
import { pagesToPdf, printPdfBlob } from '../../../../../lib/print-to-pdf';
import type { FormEnum } from '../../../../../sdk/schemas';
import { palette } from '../../../../../theme/palette';
import { usePaperForms } from '../../../hooks/use-claims';
import { apiMessage } from '../../billing-format';
import Cms1500Sheet from './cms1500-sheet';
import type { Cms1500Form, Ub04Boxes } from './paper-claim-data';
import { paperScrollSx } from './paper-claim-styles';
import Ub04Sheet from './ub04-sheet';

/**
 * Paper claims on screen, then as one PDF — every claim asked for, each on
 * its own form, a page per sheet (`pagesToPdf`, so no sheet is sliced). Print
 * hands the PDF to the browser's own viewer; Download saves it.
 */
export default function PaperClaimDialog({ claims, title, fileName, onClose }: {
  /** Claims — or, with `source: 'invoice'`, an Out of Network invoice's form for the patient. */
  claims: readonly { uuid: string; form: FormEnum; source?: 'claim' | 'invoice' }[];
  title: string;
  /** The downloaded file's name, without `.pdf`. */
  fileName: string;
  onClose: () => void;
}) {
  const { forms, isLoading, error } = usePaperForms(claims);
  const sheetsRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<'print' | 'download' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const render = async (action: 'print' | 'download') => {
    const pages = Array.from(sheetsRef.current?.querySelectorAll<HTMLElement>('[data-paper-page]') ?? []);
    if (!pages.length) return;
    setBusy(action);
    setFailure(null);
    try {
      const pdf = await pagesToPdf(pages, { paperSize: 'letter', orientation: 'portrait' });
      if (action === 'print') printPdfBlob(pdf, fileName);
      else downloadBlob(`${fileName}.pdf`, pdf);
    } catch {
      setFailure('The PDF could not be created. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const ready = !isLoading && !error && forms.length > 0;

  return (
    <CustomDialog title={title} open onClose={() => !busy && onClose()} width={{ xs: '100%', lg: 1000 }}>
      <Box sx={paperScrollSx}>
        {isLoading && <CardSkeleton fields={10} />}
        {error && <Typography role="alert" sx={{ fontSize: 14, color: palette.negative.main }}>{apiMessage(error)}</Typography>}
        {ready && (
          <Box ref={sheetsRef}>
            {forms.map((form, index) => (form.form === 'ub04'
              ? <Ub04Sheet key={`${form.claim_number}-${index}`} claimNumber={form.claim_number} boxes={form.boxes as Ub04Boxes} />
              : <Cms1500Sheet key={`${form.claim_number}-${index}`} pages={(form.boxes as Cms1500Form).pages} />))}
          </Box>
        )}
      </Box>
      {failure && <Typography role="alert" sx={{ fontSize: 13, color: palette.negative.main, mt: 1 }}>{failure}</Typography>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2 }}>
        <CustomButton variant="outline" disabled={!!busy} onClick={onClose}>Cancel</CustomButton>
        <CustomButton
          variant="outline"
          icon={<MaterialSymbol name="download" size={16} />}
          disabled={!ready || busy === 'print'}
          loading={busy === 'download'}
          onClick={() => void render('download')}
        >
          Download
        </CustomButton>
        <CustomButton
          icon={<MaterialSymbol name="print" size={16} />}
          disabled={!ready || busy === 'download'}
          loading={busy === 'print'}
          onClick={() => void render('print')}
        >
          Print
        </CustomButton>
      </Box>
    </CustomDialog>
  );
}
