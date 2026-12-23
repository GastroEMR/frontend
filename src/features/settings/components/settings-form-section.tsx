import { useState } from 'react';
import type { ReactNode } from 'react';
import { Box, ButtonBase, Collapse, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { palette } from '../../../theme/palette';

export interface SettingsFormSectionProps {
  title: string;
  /** Open on mount. Long forms can close the sections nobody fills in. */
  defaultExpanded?: boolean;
  /** A control in the header — e.g. the "+" that adds a row. */
  action?: ReactNode;
  children: ReactNode;
}

/**
 * A titled, collapsible card of form fields.
 *
 * The form counterpart of `DetailSection`, and deliberately the same shape: a
 * grey filled header, a chevron that turns, and content that settles in after
 * the height has started moving. A record and the form that edits it should not
 * look like two different products.
 *
 * The header is grey open or shut. It used to take the brand tint when open,
 * which read well on its own and badly in the place these actually appear: the
 * provider drawer stacks these against `SettingsRepeaterCard`, whose header is
 * grey, so a form of eight cards alternated green and grey by which component
 * happened to draw it. Open is said by the chevron and the accent bar, which
 * are cues about state; hue was saying something about kind.
 *
 * Open by default — a form that opens with every section shut hides the fields
 * it exists to collect. Collapsing is for getting a section you have finished
 * with out of the way.
 */
export default function SettingsFormSection({
  title,
  defaultExpanded = true,
  action,
  children,
}: SettingsFormSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <Box
      sx={{
        /* No margin of its own: the stack that holds these owns the rhythm.
           With `mb` here and a `gap` on the parent, two of these sat further
           apart than one of these beside a `SettingsRepeaterCard` — which has
           no margin — so a drawer of eight cards had two different gaps in it
           depending on which component drew each one. */
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
        // Stacked in flex columns; without this a card shrinks and clips its
        // own fields against the `overflow: hidden` above, and nothing scrolls.
        flexShrink: 0,
        transition: 'border-color 200ms ease',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          backgroundColor: palette.neutral['05'],
        }}
      >
        <ButtonBase
          onClick={() => setIsExpanded((current) => !current)}
          aria-expanded={isExpanded}
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            px: 2,
            py: 1.25,
            '&:hover': { backgroundColor: palette.neutral['10'] },
            '&.Mui-focusVisible': {
              outline: `2px solid ${palette.primary.main}`,
              outlineOffset: '-2px',
            },
          }}
        >
          <Typography
            sx={{
              fontSize: 14,
              fontWeight: 600,
              color: palette.text.primary,
            }}
          >
            {title}
          </Typography>
          <ExpandMoreIcon
            sx={{
              fontSize: 20,
              color: palette.text.secondary,
              transform: isExpanded ? 'rotate(180deg)' : 'none',
              transition: 'transform 220ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          />
        </ButtonBase>

        {/* Outside the toggle, not inside it: a "+" nested in a button that also
            collapses the card would add a row and hide it in the same click. */}
        {action && <Box sx={{ pr: 1.25, flexShrink: 0 }}>{action}</Box>}
      </Box>

      <Collapse in={isExpanded} timeout={220}>
        <Box
          sx={{
            p: 2,
            /*
             * The fields fade and settle *after* the height has started opening.
             * Without the delay they are drawn at full opacity into a box still
             * a few pixels tall, which reads as a stutter rather than as one
             * movement.
             */
            opacity: isExpanded ? 1 : 0,
            transform: isExpanded ? 'translateY(0)' : 'translateY(-6px)',
            transition: isExpanded
              ? 'opacity 220ms ease 80ms, transform 220ms ease 80ms'
              : 'opacity 120ms ease, transform 120ms ease',
          }}
        >
          {children}
        </Box>
      </Collapse>
    </Box>
  );
}
