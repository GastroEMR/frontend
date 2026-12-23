import { Box, type SxProps, type Theme } from '@mui/material';
import { consentBlocks } from '../../data/consent-blocks';

/**
 * A check-in document's text with its headings and bullet lists (KAN-1848) — the desk step,
 * the kiosk and the print sheet all read it the same way. Size and line height come from `sx`;
 * every spacing is in `em`, so it scales with them.
 */
export default function ConsentText({ paragraphs, sx }: { paragraphs: readonly string[]; sx?: SxProps<Theme> }) {
  return (
    <Box
      sx={[
        {
          '& > :first-of-type': { mt: 0 },
          '& h4': { fontSize: '1.1em', fontWeight: 700, mt: '1.6em', mb: 0, textTransform: 'uppercase', letterSpacing: '0.02em' },
          '& h5': { fontSize: '1em', fontWeight: 600, mt: '1em', mb: 0 },
          '& p': { mt: '0.6em', mb: 0 },
          '& ul': { mt: '0.4em', mb: 0, pl: '1.4em' },
          '& li + li': { mt: '0.3em' },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {consentBlocks(paragraphs).map((block, i) => {
        if (block.kind === 'list') return <ul key={i}>{block.items.map((item, j) => <li key={j}>{item}</li>)}</ul>;
        if (block.kind === 'section') return <h4 key={i}>{block.text}</h4>;
        if (block.kind === 'subsection') return <h5 key={i}>{block.text}</h5>;
        return <p key={i}>{block.text}</p>;
      })}
    </Box>
  );
}
