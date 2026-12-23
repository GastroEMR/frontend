import { Avatar } from '@mui/material';

/** Soft-bg + saturated-text colour pairs, picked deterministically per name. */
const AVATAR_COLORS: { bg: string; color: string }[] = [
  { bg: '#EAF1FE', color: '#2F6FED' }, // blue
  { bg: '#E7F6EC', color: '#12B76A' }, // green
  { bg: '#FEF0E6', color: '#F79009' }, // orange
  { bg: '#FEECEC', color: '#F04438' }, // red
  { bg: '#F0EDFE', color: '#7A5AF8' }, // purple
  { bg: '#E6F7F8', color: '#0BA5C6' }, // teal
];

/** First+last initial of a name (e.g. "John Smith" → "JS"). */
function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

/** Stable colour for a name so the same person always gets the same avatar tint. */
function colorFor(name: string): { bg: string; color: string } {
  const sum = name.split('').reduce((total, char) => total + char.charCodeAt(0), 0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

/** Circular contact avatar: the profile photo when there is one, else colour-coded initials. */
export default function ContactAvatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const tint = colorFor(name);
  return (
    <Avatar
      src={src || undefined}
      alt={name}
      sx={{
        width: size,
        height: size,
        bgcolor: tint.bg,
        color: tint.color,
        fontSize: size * 0.38,
        fontWeight: 600,
      }}
    >
      {initials(name)}
    </Avatar>
  );
}
