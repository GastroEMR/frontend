import type { ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import AddIcon from '@mui/icons-material/Add';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import { CustomButton } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { BLANK } from '../../constants/patient-chart-constants';
import {
  bandedHeadSx,
  chartCardBodySx,
  chartCardHeadSx,
  chartCardSx,
  chartCardTitleSx,
  fieldEmptySx,
  fieldGridSx,
  fieldLabelSx,
  fieldValueSx,
  itemEmptySx,
  itemHeadSx,
  itemMetaSx,
  itemSx,
  moduleActionsSx,
  moduleHeadSx,
  moduleTitleSx,
  placeholderSx,
  sectionActionsSx,
  sectionActionsFillSx,
  sectionBodySx,
  sectionHeadSx,
  sectionSx,
  sectionTitleSx,
} from './patient-chart-styles';

/** A module's head — title, optional tab strip, actions on the right — over its body. */
export function ModuleFrame({
  title,
  hideTitle,
  tabs,
  fillRow,
  actions,
  children,
}: {
  title: string;
  /** Keeps the h2 for assistive tech but lets a tab strip start at the left edge. */
  hideTitle?: boolean;
  tabs?: ReactNode;
  /** Phones: the tabs (if any) and the actions each take a whole row, the actions sharing theirs equally. */
  fillRow?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <Box sx={moduleHeadSx}>
        <Typography component="h2" sx={hideTitle ? visuallyHidden : moduleTitleSx}>
          {title}
        </Typography>
        {/* Tabs are controls; on paper the title names what was printed. */}
        {hideTitle && <Typography sx={{ ...moduleTitleSx, display: 'none', '@media print': { display: 'block' } }} aria-hidden>{title}</Typography>}
        {tabs && <Box data-no-print sx={{ minWidth: 0, maxWidth: '100%', ...(fillRow && { flex: { xs: '1 1 100%', sm: '0 1 auto' } }) }}>{tabs}</Box>}
        {actions && (
          <Box
            sx={[
              moduleActionsSx,
              // With full-width tabs the actions span the row too, sharing it equally and at one height
              // (CustomButton is <div><button/></div>, so the wrapper grows and the button fills it).
              !!fillRow && {
                width: { xs: '100%', sm: 'auto' },
                alignItems: { xs: 'stretch', sm: 'center' },
                '& > div': { flex: { xs: 1, sm: 'none' }, minWidth: 0 },
                '& > div:has(> button)': { display: 'flex' },
                '& button': { width: { xs: '100%', sm: 'auto' } },
                '@media (max-width:599.95px)': { '& button': { height: '100%' } },
              },
            ]}
            data-no-print
          >
            {actions}
          </Box>
        )}
      </Box>
      {children}
    </>
  );
}

/** A titled white card inside a module; `banded` tints its head. */
export function ChartSection({
  title,
  badge,
  action,
  banded,
  fillActions,
  children,
}: {
  title: string;
  badge?: ReactNode;
  action?: ReactNode;
  banded?: boolean;
  /** Phones: the actions take their own row under the title, two equal buttons to a row. */
  fillActions?: boolean;
  children: ReactNode;
}) {
  return (
    <Box component="section" sx={sectionSx}>
      <Box sx={banded ? bandedHeadSx : sectionHeadSx}>
        <Typography component="h3" sx={sectionTitleSx}>
          {title}
        </Typography>
        {badge}
        {action && <Box sx={[sectionActionsSx as object, !!fillActions && sectionActionsFillSx]}>{action}</Box>}
      </Box>
      <Box sx={sectionBodySx}>{children}</Box>
    </Box>
  );
}

export interface ChartField {
  label: string;
  value?: ReactNode;
  /** Spans the whole row (an address, a note). */
  wide?: boolean;
}

/**
 * Label-over-value pairs, six to a row with hairlines between; a blank value
 * reads —. Wide fields are emitted after the narrow ones so the row
 * arithmetic that draws the hairlines stays true.
 */
export function FieldGrid({ fields }: { fields: ChartField[] }) {
  const ordered = [...fields.filter((f) => !f.wide), ...fields.filter((f) => f.wide)];
  return (
    <Box sx={fieldGridSx}>
      {ordered.map((field) => {
        const empty = field.value === undefined || field.value === '' || field.value === BLANK;
        return (
          <Box key={field.label} data-wide={field.wide ? '' : undefined}>
            <Typography sx={fieldLabelSx}>{field.label}</Typography>
            <Typography component="div" sx={empty ? fieldEmptySx : fieldValueSx}>
              {empty ? BLANK : field.value}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}

export interface ChartItem {
  key: string;
  title: string;
  chip?: ReactNode;
  /** One line each, under the title. */
  meta: string[];
}

/** Bulleted rows: a title (with an optional chip) over its meta lines. */
export function ItemList({ items, emptyText }: { items: ChartItem[]; emptyText: string }) {
  if (items.length === 0) return <Typography sx={itemEmptySx}>{emptyText}</Typography>;
  return (
    <Box>
      {items.map((item) => (
        <Box key={item.key} sx={itemSx}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Box sx={itemHeadSx}>
              <span>{item.title}</span>
              {item.chip}
            </Box>
            {item.meta.filter(Boolean).map((line, index) => (
              <Typography key={index} sx={itemMetaSx}>
                {line}
              </Typography>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** One Clinical card: title, optional add / View All, a body or its empty sentence. */
export function ChartCard({
  title,
  emptyText,
  onAdd,
  onViewAll,
  children,
}: {
  title: string;
  emptyText: string;
  /** Rendered disabled when the handler is absent but the card allows adding. */
  onAdd?: (() => void) | null;
  onViewAll?: (() => void) | null;
  children?: ReactNode;
}) {
  return (
    <Box sx={chartCardSx}>
      <Box sx={chartCardHeadSx}>
        <Typography component="h3" sx={chartCardTitleSx}>
          {title}
        </Typography>
        {onViewAll !== undefined && (
          <CustomButton variant="text" size="sm" disabled={!onViewAll} onClick={onViewAll ?? undefined}>
            View All
          </CustomButton>
        )}
        {onAdd !== undefined && (
          <IconButton size="small" aria-label={`Add to ${title}`} disabled={!onAdd} onClick={onAdd ?? undefined}>
            <AddIcon sx={{ fontSize: 18 }} />
          </IconButton>
        )}
      </Box>
      <Box sx={chartCardBodySx}>{children ?? emptyText}</Box>
    </Box>
  );
}

/** A sidebar section with no module behind it yet: says it is on its way. */
export function SectionPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <ModuleFrame title={title}>
      <Box sx={placeholderSx}>
        <Box sx={{ width: 56, height: 56, borderRadius: '50%', display: 'grid', placeItems: 'center', backgroundColor: palette.primary['00'], mb: 1 }}>
          <RocketLaunchOutlinedIcon sx={{ fontSize: 28, color: palette.primary.main }} />
        </Box>
        <Box component="span" sx={{ px: 1.25, py: 0.25, borderRadius: '999px', fontSize: 12, fontWeight: 600, color: palette.primary.main, backgroundColor: palette.primary['00'] }}>
          Releasing soon
        </Box>
        <Typography sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary, mt: 0.5 }}>{title}</Typography>
        <Typography sx={{ fontSize: 13, textAlign: 'center', maxWidth: 360 }}>{description}</Typography>
      </Box>
    </ModuleFrame>
  );
}

// Promoted to the common table once the patient portal needed it too.
export { Clip } from '../../../../components/common';
