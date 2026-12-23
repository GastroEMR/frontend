import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import { MaterialSymbol } from '../../../components/common';
import { usePermissionCheck } from '../../auth/hooks/use-permissions';
import { QUICK_ACTIONS } from '../constants/quick-actions';
import DashboardCard from './dashboard-card';
import { quickActionTileSx, quickActionsStripSx, quickActionsSx } from './messages-card-styles';

/** The actions this role may take. `strip`: a full-width row above the schedule that never stretches. */
export default function QuickActionsCard({ strip = false }: { strip?: boolean }) {
  const can = usePermissionCheck();
  const actions = QUICK_ACTIONS.filter((a) => can(a.permission));

  return (
    <DashboardCard icon="auto_awesome" title="Quick Actions" sx={{ flexShrink: 0 }}>
      <Box sx={strip ? quickActionsStripSx : quickActionsSx}>
        {actions.map((a) => (
          <Box key={a.to} component={Link} to={a.to} title={a.title} sx={quickActionTileSx}>
            <MaterialSymbol name={a.icon} size={18} />
            {a.label}
          </Box>
        ))}
      </Box>
    </DashboardCard>
  );
}
