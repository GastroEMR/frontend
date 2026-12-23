import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { SIGMOID_DIAGRAM, SIGMOID_REGIONS, type IdOption } from '../../constants/report';
import { DIAGRAM_BLUE as BLUE, DIAGRAM_RED as RED, hotspotProps } from './diagram-hotspot';
import { DiagramLegend } from './diagram-parts';
import { helperSx } from './report-form-styles';

interface SigmoidDiagramProps {
  segments: IdOption[];
  /** Segment ids with at least one finding — filled red. */
  recorded: ReadonlySet<string>;
  disabled: boolean;
  onPick: (segment: string) => void;
}

/**
 * The sigmoidoscopy picture (design SVG): splenic flexure down to the rectum, the descending colon in thirds.
 * Each segment is its own clickable shape — red where findings are recorded, blue on hover or keyboard focus.
 */
export default function SigmoidDiagram({ segments, recorded, disabled, onPick }: SigmoidDiagramProps) {
  const [hot, setHot] = useState<string | null>(null);
  return (
    <Box sx={{ width: '100%', maxWidth: 240, mx: 'auto' }}>
      <Box component="svg" viewBox={`0 0 ${SIGMOID_DIAGRAM.width} ${SIGMOID_DIAGRAM.height}`} aria-label="Interactive sigmoidoscopy anatomy diagram" sx={{ width: '100%', height: 'auto', display: 'block' }}>
        {segments.filter((s) => SIGMOID_REGIONS[s.id]).map((s) => {
          const found = recorded.has(s.id);
          const lit = hot === s.id && !disabled;
          return (
            <g key={s.id} {...hotspotProps(s, found, disabled, onPick, setHot)}>
              <title>{s.label}</title>
              <path
                d={SIGMOID_REGIONS[s.id]} fill={found ? RED : lit ? palette.informative['05'] : palette.anatomy.tissue}
                stroke={lit ? BLUE : palette.anatomy.outline} strokeWidth={3} style={{ transition: 'fill 150ms' }}
              />
            </g>
          );
        })}
        {/* The descending colon's thirds. */}
        <line x1="388" y1="410" x2="468" y2="410" stroke={palette.neutral['60']} strokeWidth={1.5} strokeDasharray="6 4" />
        <line x1="388" y1="660" x2="466" y2="660" stroke={palette.neutral['60']} strokeWidth={1.5} strokeDasharray="6 4" />
      </Box>
      <DiagramLegend>
        <Typography component="span" sx={helperSx}>Click a segment to add findings</Typography>
      </DiagramLegend>
    </Box>
  );
}
