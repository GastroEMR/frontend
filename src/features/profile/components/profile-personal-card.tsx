import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import { formatDate } from '../../../lib/formatters';
import { PracticeChip, type PracticeUser } from '../../settings';
import ProfileSection from './profile-section';
import { Fact, FactGrid } from './profile-parts';

export interface ProfilePersonalCardProps {
  /** A provider account — the clinical detail is read off it. */
  user: PracticeUser;
}

/**
 * The name a provider practises under, split back into its parts — this is the
 * card somebody checks when a claim came back because the middle name is wrong,
 * which the header's joined line cannot answer.
 */
export default function ProfilePersonalCard({ user }: ProfilePersonalCardProps) {
  const detail = user.provider;
  if (!detail) return null;

  return (
    <ProfileSection
      title="Personal Details"
      icon={BadgeOutlinedIcon}
      action={detail.isCertified ? <PracticeChip label="Certified professional" /> : undefined}
    >
      <FactGrid>
        <Fact label="Prefix" value={detail.prefix} />
        <Fact label="First Name" value={user.firstName} />
        <Fact label="Middle Name" value={detail.middleName} />
        <Fact label="Last Name" value={user.lastName} />
        <Fact label="Suffix" value={detail.suffix} />
        <Fact label="Title" value={detail.title} />
        <Fact
          label="Date of Birth"
          value={detail.dateOfBirth ? formatDate(detail.dateOfBirth) : ''}
        />
        <Fact label="Gender" value={detail.gender} />
        {/* Not the provider/staff split the header chip shows — this is what
            kind of personnel they are, which several providers also have. */}
        <Fact label="Personnel Type" value={detail.providerType} />
        <Fact label="Specialty" value={detail.specialty} />
        {/* NPI and DEA are not fields of their own — both are rows in
            Identifications, the way the drawer collects them, so printing them
            here as well would show the same number twice. */}
      </FactGrid>
    </ProfileSection>
  );
}
