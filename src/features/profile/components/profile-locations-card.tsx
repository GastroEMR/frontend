import { Box, Skeleton, Typography } from '@mui/material';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import { palette } from '../../../theme/palette';
import { useActiveLocationOptions } from '../../settings';
import ProfileSection from './profile-section';
import { NoneYet } from './profile-parts';

export interface ProfileLocationsCardProps {
  /** Location ids off the account row. */
  locationIds: string[];
  /** "Working Locations" for a provider, "Assigned Locations" for staff. */
  title?: string;
}

/** The sites this account works at, each with the colour it is scheduled in. */
export default function ProfileLocationsCard({
  locationIds,
  title = 'Working Locations',
}: ProfileLocationsCardProps) {
  /* Every location, not just the active ones: somebody assigned to a site that
   * has since closed still worked there. Skeleton chips while the list loads;
   * the id is the honest fallback for one the loaded list doesn't have. */
  const { byId, isLoading } = useActiveLocationOptions();

  return (
    <ProfileSection title={title} icon={PlaceOutlinedIcon}>
      {locationIds.length === 0 ? (
        <NoneYet label="No locations assigned" />
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {locationIds.map((id) => {
            if (isLoading) {
              return <Skeleton key={id} variant="rounded" width={120} height={30} sx={{ borderRadius: '999px' }} />;
            }
            const location = byId.get(id);

            return (
              <Box
                key={id}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  pl: 0.75,
                  pr: 1.5,
                  py: 0.625,
                  borderRadius: '999px',
                  border: `1px solid ${palette.neutral['10']}`,
                  backgroundColor: palette.neutral['05'],
                }}
              >
                {/* The swatch, because that is how this person is picked out on
                    that location's schedule. */}
                <Box
                  sx={{
                    width: 14,
                    height: 14,
                    flexShrink: 0,
                    borderRadius: '50%',
                    backgroundColor: location?.color || palette.neutral['20'],
                    boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.12)',
                  }}
                />
                <Typography sx={{ fontSize: 13, color: palette.text.primary }}>
                  {location?.name ?? id}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </ProfileSection>
  );
}
