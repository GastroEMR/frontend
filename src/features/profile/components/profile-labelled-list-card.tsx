import type { SvgIconComponent } from '@mui/icons-material';
import ProfileSection from './profile-section';
import { NoneYet, TaggedRow } from './profile-parts';

export interface ProfileLabelledListCardProps {
  title: string;
  icon: SvgIconComponent;
  /** Already flattened to one string per row — the caller owns the formatting. */
  rows: { id: string; label: string; value: string }[];
  emptyLabel: string;
}

/** A card of tagged values: identifiers, emails, numbers, addresses. */
export default function ProfileLabelledListCard({
  title,
  icon,
  rows,
  emptyLabel,
}: ProfileLabelledListCardProps) {
  return (
    <ProfileSection title={title} icon={icon}>
      {rows.length === 0 ? (
        <NoneYet label={emptyLabel} />
      ) : (
        rows.map((row) => (
          <TaggedRow key={row.id} tag={row.label}>
            {row.value}
          </TaggedRow>
        ))
      )}
    </ProfileSection>
  );
}
