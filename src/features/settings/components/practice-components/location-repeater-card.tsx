import type { ReactNode } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { MaterialSymbol } from '../../../../components/common';
import { palette } from '../../../../theme/palette';

export interface LocationRepeaterCardProps {
  title: string;
  /** Column headings, in order. The grid is derived from how many there are. */
  columns: string[];
  /** One entry per row; each renders the row's fields, already in order. */
  rows: { id: string; fields: ReactNode[] }[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  /** Shown in place of the rows when there are none. */
  emptyMessage?: string;
}

/**
 * A titled card holding a small, editable list.
 *
 * Six of the location form's sections are the same shape — contact numbers,
 * billing types, cost centres, users, connection mappings, DFT billing types —
 * differing only in their columns. One component for all six means the add
 * button, the empty state, the column alignment and the delete affordance cannot
 * drift into six slightly different versions.
 *
 * Rows are added inline rather than through a sub-dialog. Each is two or three
 * short fields; opening a modal to type a phone number and closing it again is
 * more ceremony than the task deserves.
 */
export default function LocationRepeaterCard({
  title,
  columns,
  rows,
  onAdd,
  onRemove,
  emptyMessage = 'Nothing added yet.',
}: LocationRepeaterCardProps) {
  /* The delete button gets a fixed column so the fields above it stay aligned
   * with their headings whether or not a row is present. */
  const gridTemplateColumns = {
    xs: '1fr',
    sm: `${columns.map(() => 'minmax(0, 1fr)').join(' ')} 44px`,
  };

  return (
    <Box
      sx={{
        borderRadius: '10px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
        overflow: 'hidden',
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
        {rows.length > 0 && (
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
                {column}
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
                '&:last-of-type': { mb: 0 },
              }}
            >
              {row.fields.map((field, fieldIndex) => (
                <Box key={columns[fieldIndex] ?? fieldIndex} sx={{ minWidth: 0 }}>
                  {/* On a phone the grid stacks, so each field carries the
                      heading the column would otherwise have given it. */}
                  <Typography
                    sx={{
                      display: { xs: 'block', sm: 'none' },
                      mb: 0.5,
                      fontSize: 12,
                      fontWeight: 500,
                      color: palette.text.secondary,
                    }}
                  >
                    {columns[fieldIndex]}
                  </Typography>
                  {field}
                </Box>
              ))}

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
