import { Box } from '@mui/material';
import type { PracticeUser } from '../../settings';
import ProfileIdentityCard from './profile-identity-card';
import ProfileLocationsCard from './profile-locations-card';

export interface UserProfileProps {
  /** A staff account — one with no `provider` detail. */
  user: PracticeUser;
}

/**
 * A staff member's own profile, read-only.
 *
 * Deliberately short. A practice records five things about a receptionist and
 * forty about a clinician, and padding this out with the provider view's empty
 * credentialing and licence cards would suggest somebody had failed to fill
 * them in rather than that they do not apply.
 */
export default function UserProfile({ user }: UserProfileProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <ProfileIdentityCard user={user} />
      <ProfileLocationsCard locationIds={user.locations} title="Assigned Locations" />
    </Box>
  );
}
