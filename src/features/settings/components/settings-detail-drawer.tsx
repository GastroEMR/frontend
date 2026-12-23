import { useState } from 'react';
import type { ReactNode } from 'react';
import { Box, ButtonBase, Collapse, Tooltip, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { CustomButton, CustomDrawer } from '../../../components/common';
import { palette } from '../../../theme/palette';

/**
 * One label/value pair. Labels are fixed-width and never wrap so the values line
 * up down the drawer; values wrap freely.
 *
 * An absent value renders a muted em dash rather than nothing: "not recorded" is
 * a fact about the record, and a blank row reads as a rendering fault.
 */
export function DetailRow({
  label,
  children,
}: {
  label: string;
  children?: ReactNode;
}) {
  const isEmpty = children === undefined || children === null || children === '';

  return (
    <Box
      sx={{
        display: 'flex',
        // Label over value on a phone: side by side, a 140px label leaves the
        // value under 190px, and these are addresses and full names.
        flexDirection: { xs: 'column', sm: 'row' },
        gap: { xs: 0.25, sm: 2 },
        px: 2,
        py: 1.25,
        alignItems: { xs: 'stretch', sm: 'flex-start' },
        borderBottom: `1px solid ${palette.stroke['02']}`,
        '&:last-of-type': { borderBottom: 'none' },
      }}
    >
      <Typography
        sx={{
          width: { xs: '100%', sm: 140 },
          flexShrink: 0,
          fontSize: 13,
          color: palette.text.secondary,
          lineHeight: 1.6,
        }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          fontSize: 14,
          fontWeight: 500,
          color: palette.text.primary,
          lineHeight: 1.6,
          overflowWrap: 'anywhere',
        }}
      >
        {isEmpty ? (
          <Box component="span" sx={{ color: palette.text.disabled }}>
            —
          </Box>
        ) : (
          children
        )}
      </Box>
    </Box>
  );
}

/**
 * The record's identity, pinned at the top of every detail drawer: what it is
 * called, one line of context (an id, a clinic, a serial) and its status. The
 * sections below then hold only the details, so the name is never a row
 * buried under a heading.
 */
export function DetailHeader({
  title,
  subtitle,
  status,
}: {
  title: string;
  subtitle?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 2,
        pb: 2,
        mb: 2,
        borderBottom: `1px solid ${palette.stroke['03']}`,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        {/* One line each, cut with an ellipsis: a long name must not push the status off the drawer. */}
        <Tooltip title={title}>
          <Typography
            noWrap
            sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary, lineHeight: 1.4 }}
          >
            {title}
          </Typography>
        </Tooltip>
        {subtitle && (
          <Typography noWrap sx={{ mt: 0.25, fontSize: 13, color: palette.text.secondary }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {status && <Box sx={{ flexShrink: 0, pt: 0.25 }}>{status}</Box>}
    </Box>
  );
}

/**
 * A titled, collapsible group of rows, drawn as one bordered card so the
 * heading and its rows read as a unit.
 *
 * The longer records (a clinician, a pharmacy, a location) carry several
 * unrelated kinds of fact — who they are, how to reach them, where they are,
 * what payers call them — and a flat list of thirty rows gives the reader no way
 * to skip to the one they came for.
 *
 * Open by default. Collapsing is there to get a section you are not interested
 * in out of the way, not to hide the record behind a row of closed headers: a
 * detail view whose whole job is showing you a record should not open showing
 * you none of it.
 */
export function DetailSection({
  title,
  defaultExpanded = true,
  children,
}: {
  title: string;
  defaultExpanded?: boolean;
  children: ReactNode;
}) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <Box
      sx={{
        mb: 1.5,
        '&:last-of-type': { mb: 0 },
        border: `1px solid ${palette.stroke['03']}`,
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      <ButtonBase
        onClick={() => setIsExpanded((current) => !current)}
        aria-expanded={isExpanded}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          gap: 1,
          px: 2,
          py: 1.25,
          borderBottom: `1px solid ${isExpanded ? palette.stroke['03'] : 'transparent'}`,
          /*
           * A filled header rather than a line of grey capitals. Seven of these
           * stacked need to read as the structure of the record, and text alone
           * at 12px is quieter than the rows it is meant to be heading.
           *
           * Grey whether open or closed — the chevron alone says which section
           * is open, so the header does not compete with the values under it.
           */
          backgroundColor: palette.neutral['05'],
          transition: 'background-color 200ms ease',
          '&:hover': {
            backgroundColor: palette.neutral['10'],
          },
          '&.Mui-focusVisible': {
            outline: `2px solid ${palette.primary.main}`,
            outlineOffset: '-2px',
          },
        }}
      >
        <Typography
          sx={{
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: palette.text.primary,
          }}
        >
          {title}
        </Typography>
        <ExpandMoreIcon
          sx={{
            fontSize: 20,
            color: palette.text.secondary,
            // Rotated rather than swapped for a second icon, so the change
            // reads as one control turning instead of two states flickering.
            transform: isExpanded ? 'rotate(180deg)' : 'none',
            transition: 'transform 220ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        />
      </ButtonBase>

      {/* `unmountOnExit` is deliberately off: these are a handful of text rows,
          and keeping them mounted means no reflow when a section reopens. */}
      <Collapse in={isExpanded} timeout={220}>
        <Box
          sx={{
            /*
             * The rows fade and settle *after* the height has started opening.
             * Without the delay they are drawn at full opacity into a box that
             * is still a few pixels tall, which reads as a stutter rather than
             * as one movement.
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

/**
 * Multi-line free text — an address, a failure message — as its own block of
 * lines rather than one run-on string.
 */
export function DetailLines({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;

  return (
    <Box>
      {lines.map((line) => (
        <Typography key={line} sx={{ fontSize: 14, lineHeight: 1.6 }}>
          {line}
        </Typography>
      ))}
    </Box>
  );
}

export interface MasterDetailDrawerProps {
  /**
   * Driven by the record itself at every call site: the drawer opens because
   * there is something to show, and closes when there isn't.
   */
  open: boolean;
  title: string;
  onClose: () => void;
  /** An extra action pinned to the left of the footer, e.g. "Repair history". */
  secondaryAction?: ReactNode;
  width?: { xs: string; sm: string; md: string };
  children: ReactNode;
}

/**
 * The read-only detail view shared by every settings list.
 *
 * Read-only: editing is reached from the row's action menu, never from here.
 * Uses the same right-hand drawer as the create and edit forms. Each list supplies its own
 * rows; everything around them — width, spacing, the pinned footer — lives here
 * so a dozen lists cannot drift into a dozen layouts.
 *
 * At the settings root rather than inside a sub-module folder: the Master lists
 * and the Practice locations read records the same way.
 */
export default function MasterDetailDrawer({
  open,
  title,
  onClose,
  secondaryAction,
  width = { xs: '100vw', sm: '460px', md: '520px' },
  children,
}: MasterDetailDrawerProps) {
  return (
    <CustomDrawer
      open={open}
      title={title}
      onClose={onClose}
      drawerWidth={width}
    >
      {/*
        `CustomDrawer` keeps its children mounted, so the body is guarded by
        `open` at every call site — without it the fields would blank out
        mid-animation as the drawer slides away.
      */}
      {/*
        A three-part column: the drawer's own title bar above, the rows in the
        middle, the actions below. Only the middle scrolls.
        `height: 100%` of the drawer's content box plus `overflow: hidden` is
        what makes that true — a sticky footer inside a growing column drifts
        with the content it is meant to stay clear of.
      */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            // Room for a section header's focus ring, which the scroll
            // container would otherwise clip.
            px: 0.25,
            mx: -0.25,
          }}
        >
          {children}
        </Box>

        {/* Fixed at the foot of the drawer, matching the create and edit forms
            so the primary action is always in the same place. */}
        <Box
          sx={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            pt: 2,
            pb: 2,
            backgroundColor: palette.background.default,
            borderTop: `1px solid ${palette.divider}`,
          }}
        >
          {/* An empty span, not a conditional: it holds the left edge so the
              closing actions stay put whether or not there is a second action. */}
          <Box>{secondaryAction}</Box>

          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <CustomButton variant="outline" onClick={onClose}>
              Close
            </CustomButton>
          </Box>
        </Box>
      </Box>
    </CustomDrawer>
  );
}
