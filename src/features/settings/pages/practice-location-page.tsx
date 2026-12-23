import { Box, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate, useParams } from 'react-router-dom';
import { SectionPlaceholder } from '../../../components/common';
import { palette } from '../../../theme/palette';
import LocationForm from '../components/practice-components/location-form';
import LocationFormSkeleton from '../components/practice-components/location-form-skeleton';
import {
  useLocationRecord,
  useOtherLocationNames,
  usePracticeLocations,
} from '../hooks/practice-hooks/practice-use-locations';

/**
 * Add or edit one location, as a page of its own.
 *
 * A page rather than a drawer: the form runs to sixty-odd fields across a dozen
 * sections, which is more than a panel can hold without nesting one scroll
 * region inside another.
 *
 * `new` is a reserved id here — no generated id will ever collide with it,
 * because those are timestamps.
 */
export default function PracticeLocationPage() {
  const navigate = useNavigate();
  const { locationId } = useParams<{ locationId: string }>();

  const isCreating = locationId === 'new';
  /* Fetched by id rather than read out of the list: this is a route of its own,
   * so arriving by a pasted link or a refresh has no list to read from. */
  const { record: location, isLoading, notFound } = useLocationRecord(
    isCreating ? undefined : locationId,
  );

  const { handleSave } = usePracticeLocations();
  /* Every *other* location's name, so editing one does not trip the duplicate
   * check over its own. */
  const otherNames = useOtherLocationNames(location?.id);

  const backToList = () => navigate('/settings/practice/locations');

  /*
   * A hand-typed or stale id is a real way to arrive here. Saying so beats
   * rendering a blank form that silently creates a second location when saved.
   * Not while loading, though: a pending fetch is not a missing location.
   */
  if (!isCreating && !isLoading && (notFound || !location)) {
    return (
      <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, height: '100%' }}>
        <SectionPlaceholder
          title="Location not found"
          description="This location is not in the list. Go back and pick one from there."
        />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, mb: 2 }}>
        <IconButton
          aria-label="Back to locations"
          onClick={backToList}
          sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
        >
          <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
        </IconButton>
        <Typography
          component="h1"
          sx={{ fontSize: { xs: 16, sm: 18 }, fontWeight: 600, color: palette.text.primary }}
        >
          {isCreating ? 'Add New Location' : location?.name || 'Edit Location'}
        </Typography>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0 }}>
        {/*
          Only the form swaps for its skeleton — the back arrow and the heading
          stay put, so the page does not rebuild itself around the reader. The
          form is mounted with the record already in hand rather than empty and
          filled later, which is what keeps its `defaultValues` honest.
        */}
        {isLoading ? (
          <LocationFormSkeleton />
        ) : (
          <LocationForm
            location={location}
            existingNames={otherNames}
            onSave={async (draft) => {
              // Awaited, so a rejection — a name someone else has just taken —
              // stays on the form instead of navigating away from it.
              const { data } = await handleSave(draft, location?.id ?? null);
              // The list draws the server's "added/updated" sentence on arrival.
              navigate('/settings/practice/locations', { state: { flash: data.message } });
            }}
            onCancel={backToList}
          />
        )}
      </Box>
    </Box>
  );
}
