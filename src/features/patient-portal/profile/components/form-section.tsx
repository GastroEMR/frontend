import { useState, type ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import type { MaterialSymbolName } from '../../../../components/common/material-symbol/material-symbol';
import { palette } from '../../../../theme/palette';

/** The head icon's colour family, matching the EHR's registration sections. */
export type SectionTone = 'brand' | 'info' | 'warning';

const TONE: Record<SectionTone, { fill: string; text: string }> = {
  brand: { fill: palette.primary['00'], text: palette.primary['80'] },
  info: { fill: palette.informative['01'], text: palette.informative['70'] },
  warning: { fill: palette.warning['01'], text: palette.warning['70'] },
};

/**
 * One subject inside a portal write drawer: a titled, collapsible card.
 *
 * THE SAME SHAPE AS `AddSectionCard` ON THE EHR'S ADD PATIENT FORM — a tinted
 * icon square, a sunken head band, a caret — and deliberately a separate file
 * rather than an import of it. The portal is a second product that shares
 * `components/common/` with the EHR and nothing else, so reaching into
 * `features/patients/` for a component would be the one boundary this repo
 * keeps. What is shared is the LANGUAGE, not the module.
 *
 * It differs where the portal differs: `MaterialSymbol` for the glyph, because
 * that is what every other portal screen draws with.
 *
 * Sections open expanded — collapsing is for stepping past a subject already
 * done, which in a drawer of three is what somebody changing only their phone
 * number wants.
 */
export default function FormSection({
  title,
  icon,
  tone = 'brand',
  note,
  children,
}: {
  title: string;
  icon: MaterialSymbolName;
  tone?: SectionTone;
  /** One line under the head explaining the subject, when it needs one. */
  note?: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Box
      component="section"
      sx={{
        borderRadius: '10px',
        border: `1px solid ${palette.divider}`,
        backgroundColor: palette.solid.white,
        overflow: 'hidden',
      }}
    >
      {/* The whole band toggles, like the EHR's. */}
      <Box
        onClick={() => setIsOpen((open) => !open)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1.5,
          py: 1,
          cursor: 'pointer',
          backgroundColor: palette.secondary['10'],
          '&:hover h3': { color: palette.primary['80'] },
          borderBottom: isOpen ? `1px solid ${palette.divider}` : 'none',
        }}
      >
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            width: 28,
            height: 28,
            borderRadius: '6px',
            backgroundColor: TONE[tone].fill,
            color: TONE[tone].text,
          }}
        >
          <MaterialSymbol name={icon} size={16} />
        </Box>
        <Typography
          component="h3"
          sx={{
            flex: 1,
            fontSize: 14,
            fontWeight: 600,
            color: palette.text.primary,
            transition: 'color 120ms ease',
          }}
        >
          {title}
        </Typography>
        <IconButton
          size="small"
          aria-expanded={isOpen}
          aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
          onClick={(event) => {
            event.stopPropagation();
            setIsOpen((open) => !open);
          }}
        >
          <MaterialSymbol
            name="keyboard_arrow_down"
            size={18}
            color={palette.neutral['40']}
            sx={{
              transform: isOpen ? 'none' : 'rotate(-90deg)',
              transition: 'transform 150ms ease',
            }}
          />
        </IconButton>
      </Box>

      {/*
        Shown/hidden rather than animated, and the content stays MOUNTED: these
        are form fields, and unmounting a folded section would drop what is
        typed in it. The EHR's card learned the same lesson.
      */}
      <Box sx={{ p: 2, display: isOpen ? 'block' : 'none' }}>
        {note && (
          <Typography sx={{ fontSize: 12, color: palette.text.secondary, mb: 2 }}>
            {note}
          </Typography>
        )}
        {children}
      </Box>
    </Box>
  );
}

/**
 * The fields inside a section.
 *
 * `auto-fill` rather than the fixed two columns this drawer used to hard-code:
 * it is 640px on a laptop and full-width on a phone, and a fixed pair leaves
 * one field stranded per odd-numbered row at both. Same rule as the EHR's
 * `formGridSx` and the read-only `FieldGrid` on the screen behind this drawer.
 */
export function SectionGrid({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(13rem, 100%), 1fr))',
        columnGap: 2,
        rowGap: 2,
      }}
    >
      {children}
    </Box>
  );
}
