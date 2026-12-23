import { useState } from 'react';
import { useFieldArray, type Control, type FieldArrayWithId } from 'react-hook-form';
import { Box, Typography } from '@mui/material';
// SVGs: the up / down arrows are not in the Material Symbols webfont subset.
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import {
  CustomButton, CustomMultiAutoComplete, DataTable, LookupDeniedHint, MaterialSymbol, TruncatedText, type DataTableColumn,
} from '../../../../components/common';
import type { ScrubProblem } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCodeSearch } from '../../hooks/use-billing-lookups';
import { MAX_DIAGNOSES, POINTER_LETTERS, problemsAt, type ClaimEditorValues } from './claim-editor-schema';
import { cardHeadSx, mutedTextSx, searchBoxSx, sectionTitleSx } from './claim-editor-styles';
import { ScrubNotes } from './claim-scrub-notes';

type Row = FieldArrayWithId<ClaimEditorValues, 'diagnoses'>;

/**
 * The claim's diagnoses in claim order — 1 is the primary, and a line's
 * pointer names these numbers. ICDs are added from the search in the header;
 * up / down reorders, at most twelve.
 */
export default function ClaimDiagnoses({ control, readOnly, problems, onRemoved }: {
  control: Control<ClaimEditorValues>;
  readOnly: boolean;
  problems: readonly ScrubProblem[];
  /** A diagnosis left the claim — the lines stop pointing at it. */
  onRemoved: (uuid: string) => void;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'diagnoses' });
  const [search, setSearch] = useState('');
  const { codes, loading, denied, loadMore } = useCodeSearch('ICD', search);
  const full = fields.length >= MAX_DIAGNOSES;

  /** The claim's codes, ticked in the search list. */
  const ticked = fields.map((field) => ({ key: field.uuid, value: `${field.code} - ${field.description}`, chip: field.code }));

  /** A tick adds the code as the next diagnosis (up to twelve); an untick removes it and the lines' pointers to it. */
  const onTick = (next: { key: string }[]) => {
    const keep = new Set(next.map((option) => option.key));
    fields.map((field, index) => ({ field, index })).filter(({ field }) => !keep.has(field.uuid)).reverse()
      .forEach(({ field, index }) => { remove(index); onRemoved(field.uuid); });
    const kept = fields.filter((field) => keep.has(field.uuid)).length;
    next.filter((option) => !fields.some((field) => field.uuid === option.key))
      .slice(0, MAX_DIAGNOSES - kept)
      .forEach((option) => {
        const code = codes.find((row) => row.uuid === option.key);
        if (code) append({ uuid: code.uuid, code: code.code, description: code.description });
      });
  };

  const columns: DataTableColumn<Row>[] = [
    { id: 'n', label: 'Pointer', width: 72, render: (_, index) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{POINTER_LETTERS[index]}</Typography> },
    { id: 'code', label: 'ICD Code', width: 140, render: (row) => <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{row.code}</Typography> },
    {
      id: 'description',
      label: 'Description',
      render: (row, index) => (
        <Box sx={{ minWidth: 0 }}>
          <TruncatedText text={row.description} sx={{ fontSize: 14 }} />
          <ScrubNotes problems={problemsAt(problems, `diagnoses.${index + 1}`)} />
        </Box>
      ),
    },
    ...(readOnly ? [] : [{
      id: 'actions',
      label: '',
      align: 'right' as const,
      width: 120,
      pinned: false,
      render: (row: Row, index: number) => (
        <Box sx={{ display: 'inline-flex', gap: 0.25 }}>
          <CustomButton variant="text" size="sm" disabled={index === 0} aria-label={`Move ${row.code} up`} icon={<ArrowUpwardIcon sx={{ fontSize: 16 }} />} onClick={() => move(index, index - 1)} />
          <CustomButton variant="text" size="sm" disabled={index === fields.length - 1} aria-label={`Move ${row.code} down`} icon={<ArrowDownwardIcon sx={{ fontSize: 16 }} />} onClick={() => move(index, index + 1)} />
          <CustomButton
            variant="text"
            size="sm"
            aria-label={`Remove ${row.code}`}
            icon={<MaterialSymbol name="delete" size={18} color={palette.negative.main} />}
            onClick={() => { remove(index); onRemoved(row.uuid); }}
          />
        </Box>
      ),
    }]),
  ];

  return (
    <Box>
      <Box sx={cardHeadSx}>
        <Typography sx={{ ...sectionTitleSx, mb: 0 }}>ICD Code ({fields.length}/{MAX_DIAGNOSES})</Typography>
        {!readOnly && (
          <Box sx={searchBoxSx}>
            <CustomMultiAutoComplete
              options={codes.map((code) => ({ key: code.uuid, value: `${code.code} - ${code.description}`, chip: code.code, favorite: code.is_favorite }))}
              value={ticked}
              onChange={onTick}
              compact
              limit={{ max: MAX_DIAGNOSES, message: `A claim carries at most ${MAX_DIAGNOSES} ICD codes. Untick one to add another.` }}
              onLoadMore={loadMore}
              onInputChange={setSearch}
              loading={loading}
              placeholder="Select"
              ariaLabel="Search ICD codes and tick to add"
            />
          </Box>
        )}
      </Box>
      {denied && <LookupDeniedHint thing="the ICD-10 codes" />}
      <ScrubNotes problems={problemsAt(problems, 'diagnoses')} />
      <DataTable<Row>
        columns={columns}
        rows={fields}
        getRowKey={(row) => row.id}
        minWidth={560}
        ariaLabel="ICD codes"
      />
      {full && !readOnly && <Typography sx={{ ...mutedTextSx, mt: 1 }}>A claim carries at most {MAX_DIAGNOSES} diagnoses.</Typography>}
    </Box>
  );
}
