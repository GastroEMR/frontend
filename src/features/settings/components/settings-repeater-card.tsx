import type { ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { MaterialSymbol } from '../../../components/common';
import { palette } from '../../../theme/palette';

export interface SettingsRepeaterCardProps {
  title: string;
  /** Column headings, in order. The grid is derived from how many there are. */
  columns: string[];
  /** Headings that get the required asterisk — the heading is the field's label. */
  requiredColumns?: string[];
  /** One entry per row; each renders the row's fields, already in order. */
  rows: { id: string; fields: ReactNode[] }[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  /** Shown in place of the rows when there are none. */
  emptyMessage?: string;
  /**
   * Wrap each row onto this many fields per line instead of one long line.
   *
   * For a row with more parts than fit: an address is six, which at this
   * drawer's width leaves each box about 130px. Wrapping drops the shared
   * heading row — line two would sit under headings that belong to line one —
   * so every field carries its own label, the way they already do on a phone.
   */
  fieldsPerRow?: number;
}

/**
 * A titled card holding a small, editable list.
 *
 * Six of the location form's sections and five of the provider form's are the
 * same shape — contact numbers, addresses, emails, cost centres, identifiers —
 * differing only in their columns. One component for all six means the add
 * button, the empty state, the column alignment and the delete affordance cannot
 * drift into six slightly different versions.
 *
 * Rows are added inline rather than through a sub-dialog. Each is two or three
 * short fields; opening a modal to type a phone number and closing it again is
 * more ceremony than the task deserves.
 */
export default function SettingsRepeaterCard({
  title,
  columns,
  requiredColumns,
  rows,
  onAdd,
  onRemove,
  emptyMessage = 'Nothing added yet.',
  fieldsPerRow,
}: SettingsRepeaterCardProps) {
  const isWrapped = fieldsPerRow !== undefined;

  /* The same red asterisk `CustomLabel` gives a required field. */
  const heading = (column?: string) => (
    <>
      {column}
      {column && requiredColumns?.includes(column) && (
        <Box component="span" sx={{ color: palette.negative.main, ml: '0.2rem' }}>*</Box>
      )}
    </>
  );

  /* The delete button gets a fixed column so the fields above it stay aligned
   * with their headings whether or not a row is present. Wrapped rows keep the
   * button in that column and wrap the fields inside the one beside it. */
  const gridTemplateColumns = {
    xs: '1fr',
    sm: isWrapped ? '1fr 44px' : `${columns.map(() => 'minmax(0, 1fr)').join(' ')} 44px`,
  };

  return (
    <Box
      sx={{
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
        // Same reason as `SettingsFormSection`: stacked in a flex column, a card
        // left to shrink crushes its rows instead of letting the area scroll.
        flexShrink: 0,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 2,
          py: 1.25,
          backgroundColor: palette.neutral['05'],
          borderBottom: `1px solid ${palette.divider}`,
        }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
          {title}
        </Typography>
        <IconButton
          onClick={onAdd}
          size="small"
          aria-label={`Add to ${title}`}
          sx={{
            color: palette.primary.main,
            border: `1px solid ${palette.primary['20']}`,
            borderRadius: '6px',
            p: 0.375,
            '&:hover': { backgroundColor: palette.primary['00'], borderColor: palette.primary['40'] },
          }}
        >
          <AddIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>

      <Box sx={{ px: 2, py: 1.5 }}>
        {/* Headings only while there are rows to head. Above an empty state they
            label nothing and just make the card look broken. */}
        {rows.length > 0 && !isWrapped && (
          <Box
            sx={{
              display: { xs: 'none', sm: 'grid' },
              gridTemplateColumns,
              gap: 1.5,
              pb: 0.75,
            }}
          >
            {columns.map((column) => (
              <Typography
                key={column}
                sx={{ fontSize: 12, fontWeight: 500, color: palette.text.secondary }}
              >
                {heading(column)}
              </Typography>
            ))}
          </Box>
        )}

        {rows.length === 0 ? (
          <Typography
            sx={{ py: 1.5, textAlign: 'center', fontSize: 13, color: palette.text.secondary }}
          >
            {emptyMessage}
          </Typography>
        ) : (
          rows.map((row, index) => (
            <Box
              key={row.id}
              sx={{
                display: 'grid',
                gridTemplateColumns,
                gap: 1.5,
                alignItems: 'start',
                mb: 1.25,
                /* A wrapped row is two lines tall, so consecutive ones read as
                   one block of boxes without a line between them. */
                ...(isWrapped && {
                  pb: 1.25,
                  borderBottom: `1px solid ${palette.neutral['05']}`,
                }),
                '&:last-of-type': { mb: 0, pb: 0, borderBottom: 'none' },
              }}
            >
              {/* Wrapped rows put their fields in a grid of their own, so the
                  delete button keeps its single column beside all of them. */}
              <Box
                sx={
                  isWrapped
                    ? {
                        display: 'grid',
                        gridTemplateColumns: {
                          xs: '1fr',
                          sm: `repeat(${fieldsPerRow}, minmax(0, 1fr))`,
                        },
                        gap: 1.5,
                        minWidth: 0,
                      }
                    : { display: 'contents' }
                }
              >
                {row.fields.map((field, fieldIndex) => (
                  <Box key={columns[fieldIndex] ?? fieldIndex} sx={{ minWidth: 0 }}>
                    {/* On a phone the grid stacks, so each field carries the
                        heading the column would otherwise have given it — and
                        a wrapped row always does, having no heading line. */}
                    <Typography
                      sx={{
                        display: isWrapped ? 'block' : { xs: 'block', sm: 'none' },
                        mb: 0.5,
                        fontSize: 12,
                        fontWeight: 500,
                        color: palette.text.secondary,
                      }}
                    >
                      {heading(columns[fieldIndex])}
                    </Typography>
                    {field}
                  </Box>
                ))}
              </Box>

              <Box sx={{ display: 'flex', justifyContent: { xs: 'flex-end', sm: 'flex-start' } }}>
                <IconButton
                  onClick={() => onRemove(index)}
                  size="small"
                  aria-label={`Remove this ${title.replace(/s$/, '').toLowerCase()}`}
                  sx={{
                    color: palette.negative.main,
                    height: 44,
                    '&:hover': { backgroundColor: palette.negative['01'] },
                  }}
                >
                  <MaterialSymbol name="delete" size={20} />
                </IconButton>
              </Box>
            </Box>
          ))
        )}
      </Box>
    </Box>
  );
}
