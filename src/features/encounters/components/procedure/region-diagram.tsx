import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { IdOption } from '../../constants/report';
import { DIAGRAM_BLUE as BLUE, DIAGRAM_RED as RED, hotspotProps } from './diagram-hotspot';
import { DiagramLegend } from './diagram-parts';
import { helperSx } from './report-form-styles';

interface RegionDiagramProps {
  /** The picture (`/colon-diagram.png`, `/egd-diagram.png`) and its pixel size, which the regions are drawn in. */
  diagram: { src: string; width: number; height: number };
  /** One polygon per segment id. */
  regions: Record<string, string>;
  alt: string;
  segments: IdOption[];
  /** Segment ids with at least one finding — filled red. */
  recorded: ReadonlySet<string>;
  disabled: boolean;
  onPick: (segment: string) => void;
}

/**
 * An anatomy picture (colon, upper GI) with one clickable region per segment (reference diagrams): red where
 * findings are recorded, blue on hover or keyboard focus, outlines on demand ("Show regions").
 */
export default function RegionDiagram({ diagram, regions, alt, segments, recorded, disabled, onPick }: RegionDiagramProps) {
  const [outlines, setOutlines] = useState(false);
  const [hot, setHot] = useState<string | null>(null);
  return (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography sx={helperSx}>Click a segment to add findings</Typography>
        <CustomButton variant="text" size="sm" icon={<MaterialSymbol name={outlines ? 'visibility_off' : 'visibility'} size={16} />} onClick={() => setOutlines((v) => !v)}>
          {outlines ? 'Hide regions' : 'Show regions'}
        </CustomButton>
      </Box>
      <Box sx={{ position: 'relative', width: '100%', aspectRatio: `${diagram.width} / ${diagram.height}`, overflow: 'hidden', borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.neutral['05'] }}>
        <Box component="img" src={diagram.src} alt={alt} draggable={false} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }} />
        <Box component="svg" viewBox={`0 0 ${diagram.width} ${diagram.height}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          {segments.filter((s) => regions[s.id]).map((s) => {
            const found = recorded.has(s.id);
            const lit = hot === s.id && !disabled;
            const fill = found ? RED : lit ? BLUE : 'transparent';
            return (
              <g key={s.id} {...hotspotProps(s, found, disabled, onPick, setHot)}>
                <title>{s.label}</title>
                <polygon
                  points={regions[s.id]} fill={fill} fillOpacity={found ? 0.35 : 0.25}
                  stroke={outlines || lit ? (found ? RED : BLUE) : 'transparent'} strokeWidth={2} style={{ transition: 'fill 120ms' }}
                />
              </g>
            );
          })}
        </Box>
      </Box>
      <DiagramLegend>
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Box component="span" sx={{ width: 10, height: 10, borderRadius: '2px', backgroundColor: palette.informative['05'], border: `1px solid ${BLUE}` }} />Hover / click to add
        </Box>
      </DiagramLegend>
    </Box>
  );
}
