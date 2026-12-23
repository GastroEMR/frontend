import { Tooltip } from '@mui/material';
import GppGoodIcon from '@mui/icons-material/GppGood';
import GppMaybeIcon from '@mui/icons-material/GppMaybe';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import { formatDate } from '../../../lib/formatters';
import { ELIGIBILITY_SHIELD } from '../constants/eligibility';

/**
 * The last eligibility answer for a visit, read only — the Appointments tab's and Unbilled Encounters'
 * shield. Icon only; hovering names the answer.
 */
export default function EligibilityShield({ status: raw, checkedAt }: { status: string | null; checkedAt: string | null }) {
  const status = (raw ?? 'never') as keyof typeof ELIGIBILITY_SHIELD;
  const shield = ELIGIBILITY_SHIELD[status] ?? ELIGIBILITY_SHIELD.never;
  const Icon = status === 'active' ? GppGoodIcon : status === 'never' ? ShieldOutlinedIcon : GppMaybeIcon;
  const label = `${shield.label}${checkedAt ? ` — checked ${formatDate(checkedAt)}` : ''}`;
  return (
    <Tooltip title={label}>
      <Icon aria-label={label} sx={{ fontSize: 22, color: shield.color, verticalAlign: 'middle' }} />
    </Tooltip>
  );
}
