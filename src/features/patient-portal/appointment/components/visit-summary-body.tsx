import type { ReactNode } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import { useObjectUrl } from '../../../../hooks/use-object-url';
import { getPatientPortalAppointmentsSummaryPhotoRetrieveUrl } from '../../../../sdk/patient-portal-appointments';
import { palette } from '../../../../theme/palette';
import { FlowsheetPrint } from '../../../encounters';
import { isWideBand, type BandCell, type SummaryBlock, type SummaryCard } from '../utils/visit-summary';
import {
  bandCellSx, bandLabelSx, bandNoteSx, bandSx, bandValueSx, bandWrapSx,
  photoCaptionSx, photoFrameSx, photoGridSx, photoImgSx, visitFootSx, visitListSx, visitParaSx, visitSectionSx, visitSectionTitleSx,
} from './appointment-styles';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section" sx={visitSectionSx}>
      <Typography component="h2" sx={visitSectionTitleSx}>{title}</Typography>
      {children}
    </Box>
  );
}

function Band({ cells, print = false }: { cells: BandCell[]; print?: boolean }) {
  return (
    <Box sx={bandWrapSx}>
      <Box component="dl" sx={bandSx(isWideBand(cells), print)}>
        {cells.map((cell, index) => (
          <Box key={`${cell.label}-${index}`} sx={bandCellSx(Boolean(cell.full))}>
            <Typography component="dt" sx={bandLabelSx}>{cell.label}</Typography>
            <Typography component="dd" sx={{ ...bandValueSx, m: 0, mt: 0.75 }}>{cell.value}</Typography>
            {cell.note && <Typography sx={bandNoteSx}>{cell.note}</Typography>}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/** A labelled group: the label only when the section holds more than one, as the design's single-field sections have none. */
const GroupLabel = ({ label, show }: { label: string; show: boolean }) =>
  show ? <Typography sx={{ ...bandLabelSx, mb: 0.75 }}>{label}</Typography> : null;

/** One report photo, fetched behind auth; `data-pending` holds the printed sheet until it has painted or failed. */
function Photo({ uuid, caption }: { uuid: string; caption: string }) {
  const { url, error } = useObjectUrl(getPatientPortalAppointmentsSummaryPhotoRetrieveUrl({ photo: uuid }));
  return (
    <Box component="figure" data-pending={!url && !error ? '' : undefined} sx={photoFrameSx}>
      {url ? <Box component="img" src={url} alt={caption || 'Procedure photo'} sx={photoImgSx} /> : <Skeleton variant="rectangular" sx={photoImgSx} />}
      {caption && <Typography component="figcaption" sx={photoCaptionSx}>{caption}</Typography>}
    </Box>
  );
}

function Block({ block, print }: { block: SummaryBlock; print: boolean }) {
  switch (block.kind) {
    case 'band':
      return <Band cells={block.cells} print={print} />;
    case 'prose':
      return (
        <Box sx={{ display: 'grid', gap: 2 }}>
          {block.items.map((item, index) => (
            <Box key={index}>
              <GroupLabel label={item.label} show={block.items.length > 1} />
              <Typography sx={visitParaSx}>{item.text}</Typography>
            </Box>
          ))}
        </Box>
      );
    case 'list':
      return (
        <Box sx={{ display: 'grid', gap: 2 }}>
          {block.groups.map((group, index) => (
            <Box key={index}>
              <GroupLabel label={group.label} show={Boolean(block.labelled) || block.groups.length > 1} />
              <Box component="ul" sx={visitListSx}>
                {group.lines.map((line, i) => <li key={i}>{line}</li>)}
              </Box>
            </Box>
          ))}
        </Box>
      );
    case 'table':
      return (
        <Box>
          <Typography sx={bandLabelSx}>{block.label}</Typography>
          <FlowsheetPrint columns={block.columns} rows={block.rows} />
        </Box>
      );
    case 'photos':
      return (
        <Box>
          <Typography sx={{ ...bandLabelSx, mb: 0.75 }}>{block.label}</Typography>
          <Box sx={photoGridSx}>{block.photos.map((p) => <Photo key={p.uuid} uuid={p.uuid} caption={p.caption} />)}</Box>
        </Box>
      );
  }
}

/**
 * The summary's document: Visit Details, the note's sections, the closing note. One body for the
 * screen and the printed sheet, so the paper copy says exactly what the page says.
 */
export default function VisitSummaryBody({ details, cards, phone, print = false }: { details: BandCell[]; cards: SummaryCard[]; phone: string; print?: boolean }) {
  return (
    <>
      <Section title="Visit Details"><Band cells={details} print={print} /></Section>

      {cards.length === 0 ? (
        <Section title="Summary">
          <Typography sx={{ fontSize: 15, color: palette.text.secondary }}>Your provider hasn't shared a summary for this visit yet.</Typography>
        </Section>
      ) : (
        cards.map((card) => (
          <Section key={card.id} title={card.title}>
            {card.blocks.map((block, index) => <Block key={index} block={block} print={print} />)}
          </Section>
        ))
      )}

      <Box sx={visitFootSx}>
        <MaterialSymbol name="info" size={18} color={palette.informative['70']} sx={{ mt: 0.25 }} />
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>This summary comes from your clinician's signed records</Typography>
          <Typography sx={{ fontSize: 14, color: palette.text.secondary, mt: 0.25 }}>
            If anything here is unclear, message your care team{phone ? ` or call the practice on ${phone}` : ''}.
          </Typography>
        </Box>
      </Box>
    </>
  );
}
