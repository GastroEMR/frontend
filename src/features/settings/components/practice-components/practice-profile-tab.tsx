import { Box, ButtonBase, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { usePracticeProfiles } from '../../hooks/practice-hooks/practice-use-profiles';
import EditPracticeProfileDrawer from './edit-practice-profile-drawer';
import { PracticeBasicInformationCard, PracticeBillingCard } from './practice-detail-cards';
import PracticeProfileSkeleton from './practice-profile-skeleton';
import PracticeSummaryCard from './practice-summary-card';

export interface PracticeProfileTabProps {
  /** Whether the page's Edit Details button has opened the drawer. */
  isEditOpen: boolean;
  onCloseEdit: () => void;
}

/**
 * The Profile tab: which entity you are looking at, and everything about it.
 *
 * The switcher is not decoration. A GI practice bills as two entities — the
 * clinic raises the professional fee, the surgery centre raises the facility fee
 * for the same case — under different NPIs, on different claim forms, to
 * different fee schedules. Nearly every field below differs between them, so the
 * screen has to make it obvious which one is on show.
 */
export default function PracticeProfileTab({ isEditOpen, onCloseEdit }: PracticeProfileTabProps) {
  const { profiles, selected, selectedId, setSelectedId, handleSave, isLoading } =
    usePracticeProfiles();
  const { showSuccess, snackbar } = useSnackbar();

  if (isLoading) return <PracticeProfileSkeleton />;

  // Fetched and empty: the seeder has not been run against this database.
  // Saying so beats a blank tab that looks like a hung request.
  if (!selected) {
    return (
      <Typography sx={{ p: 3, fontSize: 14, color: palette.text.secondary }}>
        No practice profile has been set up yet.
      </Typography>
    );
  }

  return (
    <Box sx={{ height: '100%', minHeight: 0, overflowY: 'auto', px: 0.25, pb: 0.5 }}>
      {/* Entity switcher */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        {profiles.map((profile) => {
          const isActive = profile.id === selectedId;

          return (
            <ButtonBase
              key={profile.id}
              onClick={() => setSelectedId(profile.id)}
              aria-current={isActive}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 0.25,
                // Side by side on a phone too: two equal halves, the kind line wrapping if it must.
                flex: { xs: '1 1 0', sm: '0 0 auto' },
                minWidth: { xs: 0, sm: 172 },
                px: 2,
                py: 1.25,
                borderRadius: '10px',
                textAlign: 'left',
                backgroundColor: isActive ? palette.primary['00'] : palette.background.default,
                // Two pixels, not one, on the active card: at 1px against a pale
                // fill the selection is easy to miss between two cards.
                border: `2px solid ${isActive ? palette.primary.main : palette.neutral['10']}`,
                transition: 'background-color 120ms ease, border-color 120ms ease',
                '&:hover': { borderColor: isActive ? palette.primary.main : palette.neutral['20'] },
                '&.Mui-focusVisible': {
                  outline: `2px solid ${palette.primary.main}`,
                  outlineOffset: '2px',
                },
              }}
            >
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: isActive ? palette.primary['90'] : palette.text.primary,
                }}
              >
                {profile.shortName}
              </Typography>
              {/* The one line that says what the short name means — "ASC" is
                  jargon to anyone who has not billed one. */}
              <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                {profile.kind}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>

      <Box
        sx={{
          display: 'grid',
          // The summary column is fixed rather than fractional: it holds a
          // phone number and an address, which have a natural width, while the
          // cards beside it take whatever is left.
          gridTemplateColumns: { xs: '1fr', md: '320px minmax(0, 1fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <PracticeSummaryCard profile={selected} />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <PracticeBasicInformationCard profile={selected} />
          <PracticeBillingCard profile={selected} />
        </Box>
      </Box>

      {/*
        Keyed by profile so switching entities remounts the form with the other
        one's values. `CustomDrawer` keeps its children mounted, so without this
        the clinic's details would still be sitting in the ASC's form.
      */}
      <EditPracticeProfileDrawer
        key={selected.id}
        open={isEditOpen}
        onClose={onCloseEdit}
        profile={selected}
        // A rejection stays in the drawer, under the form that caused it; only
        // the success is worth a toast, worded as every other settings save is.
        onSave={async (draft) => {
          await handleSave(draft);
          showSuccess(`${draft.name} updated.`);
        }}
      />
      {snackbar}
    </Box>
  );
}
