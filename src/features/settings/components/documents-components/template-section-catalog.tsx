import { useState } from 'react';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import { CustomSearchFilter } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { TEMPLATE_GROUP_LABELS } from '../../constants/documents-constants/note-template-constants';
import type { TemplateField, TemplateSectionGroup } from '../../types';

export interface TemplateSectionCatalogProps {
  /** The palette, grouped in the API's order. */
  groups: Map<TemplateSectionGroup, TemplateField[]>;
  isLoading: boolean;
  /** Fields already placed at least once, in template order — ticked, listed in that order, and still addable again. */
  usedKeys: Set<string>;
  /** Click adds to the end; the same row can also be dragged into the template. */
  onAdd: (field: TemplateField) => void;
}

/** The MIME type a dragged catalog row carries its field key in. */
export const SECTION_DRAG_TYPE = 'application/x-template-section';

/**
 * Everything a template can be built from, grouped and searchable.
 *
 * Both ways in are offered because both are natural: dragging when you are
 * placing a section between two others, clicking when you are simply adding the
 * next one — and clicking is the accessible path, which drag alone is not.
 */
export default function TemplateSectionCatalog({
  groups,
  isLoading,
  usedKeys,
  onAdd,
}: TemplateSectionCatalogProps) {
  const [query, setQuery] = useState('');

  const needle = query.trim().toLowerCase();
  // Placed fields read in the template's order, so the list matches the note as it is rearranged;
  // the rest keep the catalog's order below them (a stable sort).
  const rank = new Map([...usedKeys].map((key, index) => [key, index]));
  const byTemplate = (a: TemplateField, b: TemplateField) =>
    (rank.get(a.key) ?? rank.size) - (rank.get(b.key) ?? rank.size);
  // Filtered on the way out, so empty groups simply do not appear.
  const visible = [...groups]
    .map(([group, fields]) => [
      group,
      fields.filter((field) => !needle || field.label.toLowerCase().includes(needle)).sort(byTemplate),
    ] as const)
    .filter(([, fields]) => fields.length > 0);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        p: 1.5,
        borderRadius: '12px',
        border: `1px solid ${palette.neutral['10']}`,
        backgroundColor: palette.background.default,
      }}
    >
      <Box sx={{ flexShrink: 0, mb: 1 }}>
        <CustomSearchFilter
          textData={{ placeholder: 'Search fields by name...' }}
          hasStartSearchIcon
          onSearch={setQuery}
          width="100%"
        />
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
        {isLoading ? (
          Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={38} sx={{ mb: 0.75, borderRadius: '8px' }} />
          ))
        ) : visible.length === 0 ? (
          <Typography sx={{ py: 3, textAlign: 'center', fontSize: 13, color: palette.text.disabled }}>
            No fields match your search.
          </Typography>
        ) : (
          visible.map(([group, fields]) => (
            <Box key={group} sx={{ mb: 1.5 }}>
              <Typography
                sx={{
                  mb: 0.75,
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: palette.text.secondary,
                }}
              >
                {TEMPLATE_GROUP_LABELS[group]}
              </Typography>

              {fields.map((field) => {
                const used = usedKeys.has(field.key);
                return (
                  <ButtonBase
                    key={field.key}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData(SECTION_DRAG_TYPE, field.key)}
                    onClick={() => onAdd(field)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      gap: 1,
                      width: '100%',
                      mb: 0.75,
                      px: 1.25,
                      py: 1,
                      cursor: 'grab',
                      textAlign: 'left',
                      borderRadius: '8px',
                      border: `1px solid ${palette.neutral['10']}`,
                      backgroundColor: palette.background.default,
                      color: palette.text.primary,
                      '&:hover': { borderColor: palette.primary.main, backgroundColor: palette.primary['00'] },
                      '&.Mui-focusVisible': {
                        outline: `2px solid ${palette.primary.main}`,
                        outlineOffset: '-2px',
                      },
                    }}
                  >
                    {used ? (
                      <CheckIcon sx={{ fontSize: 16, color: palette.primary.main, flexShrink: 0 }} />
                    ) : (
                      <AddIcon sx={{ fontSize: 16, color: palette.text.secondary, flexShrink: 0 }} />
                    )}
                    <Typography sx={{ fontSize: 14, color: 'inherit' }}>{field.label}</Typography>
                  </ButtonBase>
                );
              })}
            </Box>
          ))
        )}
      </Box>
    </Box>
  );
}
