import { Box } from '@mui/material';
import { Link } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { CHART_NAV, type ChartSectionId } from '../../constants/patient-chart-constants';
import { chartSectionPath } from '../../hooks/use-chart-section';
import { usePermissionCheck } from '../../../auth/hooks/use-permissions';
import { palette } from '../../../../theme/palette';
import { sidebarRowSx, sidebarSx } from './patient-chart-styles';

/** The chart's sections, then a way back to the list. Real links, so Back and middle-click work. */
export default function ChartSidebar({ uuid, active }: { uuid: string; active: ChartSectionId }) {
  const can = usePermissionCheck();
  return (
    <Box component="nav" aria-label="Chart sections" sx={sidebarSx} data-no-print>
      {CHART_NAV.filter((row) => can(row.permission)).map(({ id, label, Icon }) => (
        <Box
          key={id}
          component={Link}
          to={chartSectionPath(uuid, id)}
          sx={sidebarRowSx}
          aria-current={id === active ? 'page' : undefined}
          // On the phone strip the active tab can sit past the edge.
          ref={id === active ? (el: HTMLElement | null) => {
            // Scroll only the strip, never the page.
            if (el?.parentElement) el.parentElement.scrollLeft = el.offsetLeft - el.parentElement.offsetLeft - 16;
          } : undefined}
        >
          <Icon />
          {label}
        </Box>
      ))}
      {/* Pinned to the foot of the rail: back to the patient list. */}
      <Box component={Link} to="/patients" sx={{ ...sidebarRowSx, mt: { md: 'auto' }, borderTop: { md: `1px solid ${palette.divider}` } }}>
        <ArrowBackIcon />
        Back to Patients
      </Box>
    </Box>
  );
}
