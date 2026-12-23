import type { ReactNode } from 'react';
import { Badge } from '@mui/material';

/** The applied-filter count over a Filter button, as on Patients and the Time Report. */
export default function FilterBadge({ count, children }: { count: number; children: ReactNode }) {
  return (
    <Badge badgeContent={count} color="primary" invisible={count === 0} sx={{ '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 } }}>
      {children}
    </Badge>
  );
}
