import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';
import { noteSx } from '../../schedule/components/coverage-run-styles';
import type { FaxPageItem } from '../data/fax-pages-data';
import { addSource, barcodeNotFirst, FAX_SOURCES, movePage, pagesLock, pageToFront, removePage } from '../hooks/use-fax-pages';
import { TonePill } from './referral-badges';
import { buttonSm } from './referral-control-styles';
import { headingSx } from './referral-fax-agent-styles';
import { builderListSx, builderLockSx, builderMovesSx, builderNameSx, builderNumberSx, builderQuietSx, builderSx } from './referral-fax-page-builder-styles';

/**
 * Send a Fax, page by page: pick documents from a chart or scans with no chart, then put the pages in the order they
 * go out, drop the ones that should not, and put the barcode page first. A design on sample documents: no PDF is split.
 */
export default function ReferralFaxPageBuilder({ pages, onChange }: { pages: FaxPageItem[]; onChange: (pages: FaxPageItem[]) => void }) {
  const barcode = barcodeNotFirst(pages);
  const lock = pagesLock(pages);
  return (
    <Box sx={builderSx}>
      <div>
        <Typography component="h4" sx={headingSx}>Add documents</Typography>
        <Typography sx={builderQuietSx}>From a chart, or a scan with no chart. A fax does not need a patient: an order or a records request goes out as it is.</Typography>
      </div>
      <Box component="ul" aria-label="Documents to add" sx={builderListSx}>
        {FAX_SOURCES.map((source) => {
          const added = source.pages.every((_, index) => pages.some(({ id }) => id === `${source.id}-${index}`));
          return (
            <li key={source.id}>
              <Box sx={builderNameSx}>
                {source.name}
                <span>{source.patient ? `Chart of ${source.patient}` : 'No chart'} · {source.pages.length} page{source.pages.length === 1 ? '' : 's'}</span>
              </Box>
              <TonePill tone={source.kind === 'chart' ? 'info' : 'neutral'} label={source.kind === 'chart' ? 'From a chart' : 'Scanned'} />
              <CustomButton variant="outline" size="sm" sx={buttonSm} disabled={added} onClick={() => onChange(addSource(pages, source))}>{added ? 'Added' : 'Add'}</CustomButton>
            </li>
          );
        })}
      </Box>

      {pages.length ? (
        <>
          <Typography component="h4" sx={headingSx}>Pages in this fax, in the order they go out ({pages.length})</Typography>
          {barcode > 0 ? (
            <Box sx={noteSx()} role="status">
              <MaterialSymbol name="warning" size={18} />
              <div><strong>The barcode page is page {barcode + 1}</strong>Many receivers read the barcode page first and reject a fax that starts with another page.</div>
              <CustomButton variant="outline" size="sm" sx={buttonSm} onClick={() => onChange(pageToFront(pages, barcode))}>Move it first</CustomButton>
            </Box>
          ) : null}
          <Box component="ol" aria-label="Pages in this fax" sx={builderListSx}>
            {pages.map((page, index) => (
              <li key={page.id}>
                <Box component="span" sx={builderNumberSx}>{index + 1}</Box>
                <Box sx={builderNameSx}>
                  {page.label}
                  <span>{page.sourceName}{page.patient ? `, ${page.patient}` : ''}</span>
                </Box>
                {page.barcode ? <TonePill tone="warning" label="Barcode" /> : null}
                <Box sx={builderMovesSx}>
                  <CustomButton variant="outline" size="sm" sx={buttonSm} disabled={index === 0} aria-label={`Move page ${index + 1} up`} onClick={() => onChange(movePage(pages, index, -1))}>Up</CustomButton>
                  <CustomButton variant="outline" size="sm" sx={buttonSm} disabled={index === pages.length - 1} aria-label={`Move page ${index + 1} down`} onClick={() => onChange(movePage(pages, index, 1))}>Down</CustomButton>
                  <CustomButton variant="outline" size="sm" sx={buttonSm} aria-label={`Remove page ${index + 1}`} icon={<MaterialSymbol name="close" size={16} />} onClick={() => onChange(removePage(pages, page.id))} />
                </Box>
              </li>
            ))}
          </Box>
          {lock ? <Box role="alert" sx={builderLockSx}>{lock}</Box> : null}
        </>
      ) : null}
      <Typography sx={builderQuietSx}>Simulated. Sample documents: nothing is sent. A PDF you upload below goes out whole, after these pages.</Typography>
    </Box>
  );
}
