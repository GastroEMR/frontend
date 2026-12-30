import type { ReactElement, ReactNode } from 'react';
import { Box, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import dayjs from '../../../lib/dayjs';
import { CustomButton, DataTable, SortableHeader, type DataTableColumn } from '../../../components/common';
import { ActionMenu } from '../../../components/common/action-menu';
import { palette } from '../../../theme/palette';
import { formatPhone } from '../../../lib/formatters';
import { AgentPill } from '../../referrals/components/referral-badges';
import { LEAD_STATUS_META, fullName } from '../data/leads-mock-data';
import { REACH_OUTS } from '../data/screening-data';
import { appointmentFor, reachOutsFor, SCREENING_BADGE, screeningBadge } from '../hooks/use-screening';
import type { Lead, LeadSortKey, LeadTab, SortDirection } from '../types';
import { formatDob, formatLeadDate, formatRejection } from './lead-format';
import { useItemGate, usePermissionCheck } from '../../auth/hooks/use-permissions';
import PermissionGate from '../../auth/components/permission-gate';

import LeadStatusChip from './lead-status-chip';
import {
  ACTIONS_COLUMN_WIDTH,
  actionsCellSx,
  labelledButtonStyle,
  nameSx,
  timeSubSx,
  truncateCellSx,
} from './leads-table-styles';

interface LeadsTableProps {
  tab: LeadTab;
  rows: Lead[];
  searched?: boolean;
  filtered?: boolean;
  error?: boolean;
  loading?: boolean;
  directionFor: (key: LeadSortKey) => SortDirection | null;
  onToggleSort: (key: LeadSortKey) => void;
  /** Row click and "View Details" both open the details dialog. */
  onOpen: (lead: Lead) => void;
  onReject: (lead: Lead) => void;
  onReopen: (lead: Lead) => void;
  onConvert: (lead: Lead) => void;
  /** Converted rows: open the patient the lead became. */
  onViewPatient: (lead: Lead) => void;
  footer: ReactNode;
}

/**
 * The leads list. Columns per tab: the inbox shows Status, the Rejected tab
 * swaps it for the Reason the lead was turned away — on that tab every status
 * would read "Rejected".
 */
export default function LeadsTable({
  tab,
  rows,
  searched,
  filtered,
  error,
  loading,
  directionFor,
  onToggleSort,
  onOpen,
  onReject,
  onReopen,
  onConvert,
  onViewPatient,
  footer,
}: LeadsTableProps) {
  const gate = useItemGate();
  const can = usePermissionCheck();
  // Below laptop width the 14% actions column cannot hold the labelled button.
  const iconOnly = useMediaQuery(useTheme().breakpoints.down('lg'));
  /**
   * A row button the role may lack. Allowed: the tooltip carries the label the
   * icon-only button drops. Denied: the gate gets the button itself, so it greys
   * out — gating the tooltip wrapper left it clickable (KAN-2084).
   */
  const gatedButton = (permission: string, label: string, button: ReactElement<{ disabled?: boolean }>) =>
    can(permission) ? (
      <Tooltip title={iconOnly ? label : ''}>
        <Box component="span">{button}</Box>
      </Tooltip>
    ) : (
      <PermissionGate permission={permission}>{button}</PermissionGate>
    );
  const sortable = (key: LeadSortKey, label: string) => (
    <SortableHeader
      label={label}
      direction={directionFor(key)}
      onToggle={() => onToggleSort(key)}
    />
  );

  const actionsFor = (lead: Lead) => {
    if (lead.status === 'rejected') {
      return (
        <Box sx={actionsCellSx}>
          {gatedButton(
            'leads.reject_lead',
            'Reopen',
            <CustomButton
              variant="outline"
              size="sm"
              icon={<RestartAltIcon sx={{ fontSize: 16 }} />}
              aria-label="Reopen"
              sx={iconOnly ? undefined : labelledButtonStyle}
              onClick={(event) => {
                event.stopPropagation();
                onReopen(lead);
              }}
            >
              {iconOnly ? undefined : 'Reopen'}
            </CustomButton>,
          )}
          <ActionMenu
            ariaLabel={`Actions for ${fullName(lead)}`}
            items={[
              { label: 'View Details', icon: <VisibilityOutlinedIcon />, onClick: () => onOpen(lead) },
              gate({ label: 'Reopen Lead', icon: <RestartAltIcon />, onClick: () => onReopen(lead) }, 'leads.reject_lead'),
            ]}
          />
        </Box>
      );
    }

    if (lead.status === 'converted') {
      return (
        <Box sx={actionsCellSx}>
          <Tooltip title={iconOnly ? 'View Patient' : ''}>
            <Box component="span">
              <CustomButton
                variant="outline"
                size="sm"
                icon={<PersonOutlineIcon sx={{ fontSize: 16 }} />}
                aria-label="View Patient"
                sx={iconOnly ? undefined : labelledButtonStyle}
                onClick={(event) => {
                  event.stopPropagation();
                  onViewPatient(lead);
                }}
              >
                {iconOnly ? undefined : 'View Patient'}
              </CustomButton>
            </Box>
          </Tooltip>
          <ActionMenu
            ariaLabel={`Actions for ${fullName(lead)}`}
            items={[{ label: 'View Details', icon: <VisibilityOutlinedIcon />, onClick: () => onOpen(lead) }]}
          />
        </Box>
      );
    }

    return (
      <Box sx={actionsCellSx}>
        {gatedButton(
          'leads.convert_lead',
          'Convert to Patient',
          <CustomButton
            size="sm"
            icon={<PersonAddAlt1Icon sx={{ fontSize: 16 }} />}
            aria-label="Convert to Patient"
            sx={iconOnly ? undefined : labelledButtonStyle}
            onClick={(event) => {
              event.stopPropagation();
              onConvert(lead);
            }}
          >
            {iconOnly ? undefined : 'Convert to Patient'}
          </CustomButton>,
        )}
        <ActionMenu
          ariaLabel={`Actions for ${fullName(lead)}`}
          items={[
            { label: 'View Details', icon: <VisibilityOutlinedIcon />, onClick: () => onOpen(lead) },
            gate(
              { label: 'Reject Lead', icon: <CloseIcon />, onClick: () => onReject(lead), color: palette.negative.main },
              'leads.reject_lead',
            ),
          ]}
        />
      </Box>
    );
  };

  const columns: DataTableColumn<Lead>[] = [
    {
      id: 'name',
      label: sortable('name', 'Lead Name'),
      width: '15%',
      render: (lead) => {
        const badge = LEAD_STATUS_META[lead.status].open ? screeningBadge(lead.phone) : undefined;
        return (
          <>
            <Typography sx={nameSx}>{fullName(lead)}</Typography>
            {lead.source !== 'Website' ? <Box sx={{ fontSize: 12, color: 'text.secondary' }}>{lead.source}</Box> : null}
            {badge && badge !== SCREENING_BADGE.routine ? <AgentPill {...badge} /> : null}
          </>
        );
      },
    },
    {
      id: 'dob',
      label: 'DOB',
      width: '9%',
      render: (lead) => formatDob(lead.dob),
    },
    {
      id: 'phone',
      label: 'Phone',
      width: '12%',
      render: (lead) => (lead.phone ? formatPhone(lead.phone) : '—'),
    },
    {
      id: 'email',
      label: 'Email',
      // No width: the one auto column soaks up the spare space, so the px Actions column (and its divider) stays tight.
      cellSx: truncateCellSx,
      render: (lead) => lead.email || '—',
    },
    {
      id: 'submittedAt',
      label: sortable('submittedAt', 'Submitted On'),
      width: '12%',
      render: (lead) => (
        <Box>
          {formatLeadDate(lead.submittedAt)}
          <Typography sx={timeSubSx}>{dayjs(lead.submittedAt).format('hh:mm A')}</Typography>
        </Box>
      ),
    },
    {
      id: 'reachOuts',
      label: 'Reach-outs',
      width: '13%',
      // 1st, 2nd and 3rd reach-out, so staff see when each lead was contacted (asked for on the 29 Dec 2026 call).
      render: (lead) => {
        const made = reachOutsFor(lead.phone);
        return made.length ? (
          <Box sx={{ fontSize: 12, lineHeight: 1.5 }}>
            {made.slice(0, REACH_OUTS.length).map(({ at }, index) => <div key={at}>{REACH_OUTS[index]}: {dayjs(at).format('MMM D, hh:mm A')}</div>)}
          </Box>
        ) : '—';
      },
    },
    {
      id: 'appointment',
      label: 'Appointment',
      width: '11%',
      render: (lead) => appointmentFor(lead.phone) ?? '—',
    },
    tab === 'rejected'
      ? {
          id: 'reason',
          label: 'Reason',
          width: '11%',
          cellSx: truncateCellSx,
          render: (lead) => formatRejection(lead.rejection),
        }
      : {
          id: 'status',
          label: sortable('status', 'Status'),
          width: '11%',
          render: (lead) => <LeadStatusChip status={lead.status} />,
        },
    {
      id: 'actions',
      label: 'Action',
      // Fixed px: the labelled button plus the menu, not a share of the screen.
      width: iconOnly ? 120 : ACTIONS_COLUMN_WIDTH,
      align: 'right',
      render: actionsFor,
    },
  ];

  return (
    <DataTable<Lead>
      columns={columns}
      rows={rows}
      getRowKey={(lead) => lead.id}
      minWidth={1180}
      // Below lg: size columns by content so email / DOB / phone show whole (the table scrolls sideways).
      tableLayout={iconOnly ? 'auto' : 'fixed'}
      fillHeight
      searched={searched}
      filtered={filtered}
      error={error}
      loading={loading}
      onRowClick={onOpen}
      footer={footer}
    />
  );
}
