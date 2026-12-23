import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import FolderSharedOutlinedIcon from '@mui/icons-material/FolderSharedOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import InsertChartOutlinedIcon from '@mui/icons-material/InsertChartOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import MedicalInformationOutlinedIcon from '@mui/icons-material/MedicalInformationOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SwapHorizOutlinedIcon from '@mui/icons-material/SwapHorizOutlined';
import { EdgeScroller } from '../../../../components/common';
import { palette } from '../../../../theme/palette';
import type { PermissionModule } from '../../types';

export interface RoleModuleRailProps {
  modules: PermissionModule[];
  activeModule: string;
  onSelect: (id: string) => void;
  /** How many of each module's permissions the draft grants. */
  grantedFor: (module: PermissionModule) => number;
  /** False while a search is running and this module has no matches. */
  hasMatches: (module: PermissionModule) => boolean;
}

/** One 18px outlined icon per module, resolved from the code prefix. */
const ICONS: Record<string, ReactNode> = {
  users: <ManageAccountsOutlinedIcon sx={{ fontSize: 18 }} />,
  dashboard: <DashboardOutlinedIcon sx={{ fontSize: 18 }} />,
  leads: <PersonSearchOutlinedIcon sx={{ fontSize: 18 }} />,
  patients: <PeopleOutlineIcon sx={{ fontSize: 18 }} />,
  chart: <FolderSharedOutlinedIcon sx={{ fontSize: 18 }} />,
  schedule: <CalendarMonthOutlinedIcon sx={{ fontSize: 18 }} />,
  encounters: <MedicalInformationOutlinedIcon sx={{ fontSize: 18 }} />,
  complications: <ReportProblemOutlinedIcon sx={{ fontSize: 18 }} />,
  communications: <ChatOutlinedIcon sx={{ fontSize: 18 }} />,
  referrals: <SwapHorizOutlinedIcon sx={{ fontSize: 18 }} />,
  tasks: <AssignmentOutlinedIcon sx={{ fontSize: 18 }} />,
  billing: <PaymentsOutlinedIcon sx={{ fontSize: 18 }} />,
  reports: <InsertChartOutlinedIcon sx={{ fontSize: 18 }} />,
  inventory: <Inventory2OutlinedIcon sx={{ fontSize: 18 }} />,
  settings: <SettingsOutlinedIcon sx={{ fontSize: 18 }} />,
};

/**
 * The module rail: where you are in 203 permissions, and what is left to set.
 *
 * Below `md` it stops being a rail and becomes a horizontal chip row. A vertical
 * list of fifteen modules above the content it selects would push the actual
 * toggles off a phone screen entirely.
 */
export default function RoleModuleRail({
  modules,
  activeModule,
  onSelect,
  grantedFor,
  hasMatches,
}: RoleModuleRailProps) {
  const rows = modules.map((module) => {
    const isActive = module.id === activeModule;
    const granted = grantedFor(module);
    const isComplete = granted === module.total;
    const dimmed = !hasMatches(module);

    return { module, isActive, granted, isComplete, dimmed };
  });

  return (
    <>
      {/* Vertical rail, md and up */}
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
          minHeight: 0,
          overflowY: 'auto',
          py: 0.5,
          borderRadius: '10px',
          border: `1px solid ${palette.neutral['10']}`,
          backgroundColor: palette.background.default,
          boxShadow: '0 1px 3px rgba(16, 24, 40, 0.08)',
        }}
      >
        {rows.map(({ module, isActive, granted, isComplete, dimmed }) => (
          <Box
            component="button"
            type="button"
            key={module.id}
            onClick={() => onSelect(module.id)}
            aria-current={isActive ? 'true' : undefined}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              width: '100%',
              minHeight: 40,
              px: 1.5,
              py: 0.75,
              cursor: 'pointer',
              border: 'none',
              textAlign: 'left',
              // Greyed rather than removed while searching: a module with no
              // matches still has permissions, and dropping it from the rail
              // would make the list jump about as you type.
              opacity: dimmed ? 0.4 : 1,
              backgroundColor: isActive ? palette.primary['00'] : 'transparent',
              borderLeft: `3px solid ${isActive ? palette.primary.main : 'transparent'}`,
              transition: 'background-color 120ms ease',
              '&:hover': {
                backgroundColor: isActive ? palette.primary['00'] : palette.neutral['05'],
              },
              '&:focus-visible': {
                outline: `2px solid ${palette.primary.main}`,
                outlineOffset: '-2px',
              },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flexShrink: 0,
                color: isActive ? palette.primary.main : palette.text.secondary,
              }}
            >
              {ICONS[module.id]}
            </Box>

            <Typography
              sx={{
                flex: 1,
                minWidth: 0,
                fontSize: 14,
                fontWeight: isActive ? 600 : 500,
                color: isActive ? palette.primary['90'] : palette.text.primary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {module.label}
            </Typography>

            {/* A count, not a bar. "7/7" says both how many and whether it is
                finished; a bar only half answers the second. */}
            <Typography
              sx={{
                flexShrink: 0,
                fontSize: 12,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color: isComplete ? palette.primary.main : palette.text.secondary,
              }}
            >
              {granted}/{module.total}
            </Typography>
          </Box>
        ))}
      </Box>

      {/* Chip row, below md */}
      <EdgeScroller
        sx={{ display: { xs: 'block', md: 'none' }, flexShrink: 0 }}
        contentSx={{ display: 'flex', gap: 1, py: 0.5 }}
        fadeColor={palette.neutral['05']}
        aria-label="Permission modules"
      >
        {rows.map(({ module, isActive, granted, isComplete, dimmed }) => (
          <Box
            component="button"
            type="button"
            key={module.id}
            onClick={() => onSelect(module.id)}
            aria-current={isActive ? 'true' : undefined}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              flexShrink: 0,
              px: 1.25,
              py: 0.75,
              cursor: 'pointer',
              borderRadius: '999px',
              opacity: dimmed ? 0.4 : 1,
              backgroundColor: isActive ? palette.primary['00'] : palette.background.default,
              border: `1px solid ${isActive ? palette.primary.main : palette.neutral['10']}`,
              color: isActive ? palette.primary['90'] : palette.text.primary,
              '&:focus-visible': {
                outline: `2px solid ${palette.primary.main}`,
                outlineOffset: '2px',
              },
            }}
          >
            <Box sx={{ display: 'flex', color: isActive ? palette.primary.main : palette.text.secondary }}>
              {ICONS[module.id]}
            </Box>
            <Typography sx={{ fontSize: 13, fontWeight: isActive ? 600 : 500, whiteSpace: 'nowrap' }}>
              {module.label}
            </Typography>
            <Typography
              sx={{
                fontSize: 12,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color: isComplete ? palette.primary.main : palette.text.secondary,
              }}
            >
              {granted}/{module.total}
            </Typography>
          </Box>
        ))}
      </EdgeScroller>
    </>
  );
}
