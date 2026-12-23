import { useState } from 'react';
import { Box, ButtonBase, useMediaQuery, useTheme } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { CardSkeleton } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import { useAppointmentTypes } from '../../hooks/appointment-hooks/appointment-use-types';
import AppointmentTypeEditor from './appointment-type-editor';
import AppointmentTypeList from './appointment-type-list';

/**
 * The Appointment Types tab: the list of types, and the editor for the one
 * selected.
 *
 * Two panes rather than a table and a drawer. A practice tunes these in a
 * sitting — picking a colour, nudging a duration, moving to the next — and a
 * surface that has to be opened and closed per record turns one task into forty.
 */
export default function AppointmentTypesTab({ search = '' }: { search?: string }) {
  const {
    types,
    selected,
    selectedId,
    providerOptions,
    isLoading,
    isSaving,
    saveError,
    snackbar,
    setSelectedId,
    handleSave,
    handleCreate,
    handleDelete,
  } = useAppointmentTypes(search);

  /* Below `md` the two panes become two views: the list, then the editor for the one picked, with a way back.
   * Stacked, the editor sat under a 240px list and a phone had to scroll past it to reach the form. */
  const isStacked = useMediaQuery(useTheme().breakpoints.down('md'));
  const [editing, setEditing] = useState(false);
  const showList = !isStacked || !editing;
  const showEditor = !isStacked || editing;

  /* Every other type's title, so editing one does not trip the duplicate check
   * over its own name. */
  const otherTitles = types
    .filter((type) => type.id !== selectedId)
    .map((type) => type.title)
    .filter(Boolean);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          // Stacks below `md`: side by side, the two panes would each be too
          // narrow for the titles on the left or the field rows on the right.
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '300px minmax(0, 1fr)' },
          gridTemplateRows: '1fr',
          gap: 2,
        }}
      >
        {showList && (
          <AppointmentTypeList
            types={types}
            loading={isLoading}
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              setEditing(true);
            }}
            onCreate={() => {
              handleCreate();
              setEditing(true);
            }}
          />
        )}

        {showEditor && (
        <Box
          sx={{
            // Phone only: the back link sits above the editor, which keeps its own scroll.
            display: { xs: 'flex', md: 'block' },
            flexDirection: 'column',
            minHeight: 0,
            p: 2.5,
            borderRadius: '10px',
            border: `1px solid ${palette.neutral['10']}`,
            backgroundColor: palette.background.default,
          }}
        >
          {isStacked && (
            <ButtonBase
              onClick={() => setEditing(false)}
              sx={{ gap: 0.75, mb: 1.5, fontSize: 14, fontWeight: 500, color: palette.primary['50'], alignSelf: 'flex-start' }}
            >
              <ArrowBackIosNewIcon sx={{ fontSize: 12 }} />
              All appointment types
            </ButtonBase>
          )}
          {selected ? (
            /*
             * Keyed by id so switching types remounts the form with fresh
             * defaults. Resetting from an effect would render the previous
             * type's values once first, and trips the repo's
             * `set-state-in-effect` rule.
             */
            <AppointmentTypeEditor
              key={selected.id}
              type={selected}
              existingTitles={otherTitles}
              providerOptions={providerOptions}
              saveError={saveError}
              isSaving={isSaving}
              onSave={handleSave}
              onDelete={(id) => {
                handleDelete(id);
                setEditing(false);
              }}
            />
          ) : isLoading ? (
            <CardSkeleton fields={6} />
          ) : (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                textAlign: 'center',
                color: palette.text.secondary,
                fontSize: 14,
              }}
            >
              {/* Reachable only by deleting the last type — rare, but it is the
                  one state where the editor has nothing to show. */}
              No appointment types yet. Use New to add the first one.
            </Box>
          )}
        </Box>
        )}
      </Box>
      {snackbar}
    </Box>
  );
}
