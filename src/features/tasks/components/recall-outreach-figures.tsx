import { Box } from '@mui/material';
import { figuresSx } from './recall-outreach-styles';

/** The batch in a few numbers. */
export default function Figures({ items }: { items: [value: number | string, label: string][] }) {
  return (
    <Box component="dl" sx={figuresSx}>
      {items.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </Box>
  );
}
