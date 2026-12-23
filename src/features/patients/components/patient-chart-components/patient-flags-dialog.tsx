import { useState } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { CustomButton, CustomDialog, CustomSelect } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { thinScrollbarSx } from '../../../../theme/scrollbar';
import type { ChartFlag } from '../../hooks/use-patient-flags';

interface PatientFlagsDialogProps {
  /** Flags on the chart now — the dialog opens showing these. */
  flags: ChartFlag[];
  /** The signed-in provider's labels, minus those already on the chart. */
  catalogue: ChartFlag[];
  isSaving: boolean;
  onClose: () => void;
  /**
   * Called once with the finished list. The banner works out what was added
   * and what was taken off; the dialog only knows what the user wants.
   */
  onSave: (next: ChartFlag[]) => Promise<void>;
}

/** A chip in the flag's own colour, as the banner draws it. */
function FlagChip({ flag }: { flag: ChartFlag }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.25,
        py: 0.25,
        borderRadius: '999px',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        border: `1px solid ${flag.color}`,
        backgroundColor: `${flag.color}14`,
        color: flag.color,
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: flag.color }}
      />
      {flag.name}
    </Box>
  );
}

/**
 * The chart's flag editor: pick a label, add it, see what each one asks for,
 * take one off, save.
 *
 * STAGED, NOT LIVE. The rows are a draft of the chart's flags — nothing hits
 * the API until "Save flags", so a wrong pick is a click on the bin rather
 * than a request and its undo. Cancel throws the draft away.
 *
 * A list, not a table: two facts per row (the chip, what it asks for) and a
 * bin is a row of cards, and a table's header would be the only thing on it
 * that says nothing.
 */
export default function PatientFlagsDialog({
  flags,
  catalogue,
  isSaving,
  onClose,
  onSave,
}: PatientFlagsDialogProps) {
  const [draft, setDraft] = useState<ChartFlag[]>(flags);
  const [selected, setSelected] = useState('');

  // Everything the picker could offer: the catalogue (already minus what is
  // on the chart) plus the chart's own rows, so a flag taken off in this
  // dialog can be put back. Minus whatever is staged right now.
  const pool = [...catalogue, ...flags];
  const staged = new Set(draft.map((flag) => flag.flagUuid));
  const options = pool
    .filter((flag) => !staged.has(flag.flagUuid))
    .map((flag) => ({ value: flag.flagUuid, label: flag.name }));

  const addSelected = () => {
    const flag = pool.find((candidate) => candidate.flagUuid === selected);
    if (!flag) return;
    setDraft((current) => [...current, flag]);
    setSelected('');
  };

  // Save is a no-op until the draft differs from the chart, and the button says so.
  const changed = draft.length !== flags.length || flags.some((flag) => !staged.has(flag.flagUuid));

  return (
    <CustomDialog title="Patient flags" open onClose={onClose} width="34rem">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography sx={{ fontSize: 13, color: palette.text.secondary, lineHeight: 1.5, mt: -0.5 }}>
          Flags sit on the chart banner for everyone who opens this record.
        </Typography>

        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CustomSelect
              name="flag"
              placeholder="Select"
              value={selected}
              items={options}
              onChange={(event) => setSelected(event.target.value)}
              bgWhite
            />
          </Box>
          <CustomButton
            variant="outline"
            icon={<AddIcon sx={{ fontSize: 16 }} />}
            onClick={addSelected}
            disabled={selected === ''}
          >
            Add flag
          </CustomButton>
        </Box>

        {draft.length === 0 ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 0.75,
              py: 4,
              borderRadius: '10px',
              border: `1px dashed ${palette.stroke['04']}`,
              color: palette.text.secondary,
            }}
          >
            <FlagOutlinedIcon sx={{ fontSize: 28, color: palette.text.disabled }} />
            <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary }}>
              No flags on this chart
            </Typography>
            <Typography sx={{ fontSize: 13 }}>Pick one above to add it.</Typography>
          </Box>
        ) : (
          <Box
            component="ul"
            aria-label="Flags on this chart"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              borderRadius: '10px',
              border: `1px solid ${palette.stroke['03']}`,
              // Four rows (chip line + instruction line + padding ≈ 74px each)
              // before the list scrolls, so the footer stays on a laptop screen.
              maxHeight: 296,
              overflowY: 'auto',
              // The app's thin bar, thinner still: it sits inside a bordered
              // card, and 8px there reads as a column.
              ...thinScrollbarSx,
              '&::-webkit-scrollbar': { width: '3px', height: '3px' },
            }}
          >
            {draft.map((flag, index) => (
              <Box
                component="li"
                key={flag.flagUuid}
                sx={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 1.5,
                  px: 1.75,
                  py: 1.5,
                  // The flag's colour as a rail on the row: the chip says which
                  // flag, the rail keeps saying it once the eye is on the text.
                  borderLeft: `3px solid ${flag.color}`,
                  borderTop: index === 0 ? 'none' : `1px solid ${palette.stroke['02']}`,
                  '&:hover': { backgroundColor: palette.background.page },
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box>
                    <FlagChip flag={flag} />
                  </Box>
                  <Typography
                    sx={{
                      fontSize: 14,
                      lineHeight: 1.5,
                      color: flag.description ? palette.text.primary : palette.text.disabled,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {flag.description || 'No instructions on this flag.'}
                  </Typography>
                </Box>
                <Tooltip title="Remove from chart">
                  <IconButton
                    size="small"
                    aria-label={`Remove ${flag.name}`}
                    onClick={() =>
                      setDraft((current) => current.filter((row) => row.flagUuid !== flag.flagUuid))
                    }
                    sx={{
                      mt: -0.25,
                      p: 0.5,
                      flexShrink: 0,
                      color: palette.text.secondary,
                      '&:hover': { color: palette.negative.main, backgroundColor: palette.negative['01'] },
                    }}
                  >
                    <DeleteOutlineIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
              </Box>
            ))}
          </Box>
        )}

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            pt: 1.5,
            borderTop: `1px solid ${palette.stroke['02']}`,
          }}
        >
          <Typography sx={{ flex: 1, fontSize: 13, color: palette.text.secondary }}>
            {draft.length === 1 ? '1 flag' : `${draft.length} flags`}
            {changed ? ' · unsaved changes' : ''}
          </Typography>
          <CustomButton variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </CustomButton>
          <CustomButton onClick={() => void onSave(draft)} loading={isSaving} disabled={!changed}>
            Save flags
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
