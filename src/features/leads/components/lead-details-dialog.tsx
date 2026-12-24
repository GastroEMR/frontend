import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import LocalPhoneOutlinedIcon from '@mui/icons-material/LocalPhoneOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import dayjs from '../../../lib/dayjs';
import {
  CustomButton,
  CustomDialog,
  MaterialSymbol,
  UserAvatar,
} from '../../../components/common';
import { formatPhone } from '../../../lib/formatters';
import { fullName, missingFields } from '../data/leads-mock-data';
import type { Lead } from '../types';
import LeadScreening from './lead-screening';
import LeadStatusChip from './lead-status-chip';
import { formatDob, formatLeadDate, formatLeadStamp, formatRejection, relativeDays } from './lead-format';
import PermissionGate from '../../auth/components/permission-gate';
import {
  contactCardSx,
  contactGridSx,
  contactIconSx,
  convertedAlertSx,
  convertedSubSx,
  convertedTitleSx,
  detailsBodySx,
  detailsDialogSx,
  factCardSx,
  factLabelSx,
  factMutedSx,
  factSubSx,
  factValueSx,
  identityNameSx,
  identityRowSx,
  identitySubSx,
  sectionTitleSx,
  warningAlertSx,
} from './lead-details-dialog-styles';

interface LeadDetailsDialogProps {
  lead: Lead;
  onClose: () => void;
  onReject: (lead: Lead) => void;
  onReopen: (lead: Lead) => void;
  onConvert: (lead: Lead) => void;
  /** Converted leads: open the patient the lead became. */
  onViewPatientChart: (lead: Lead) => void;
  onSuccess: (message: string) => void;
}

/** Grey label over its value, the way every card in this dialog reads. */
function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={factLabelSx}>{label}</Typography>
      <Typography component="div" sx={factValueSx}>
        {value}
      </Typography>
    </Box>
  );
}

const notProvided = <Box component="span" sx={factMutedSx}>Not provided</Box>;

/**
 * Lead details — a centred dialog, not a drawer: reviewing an inbox is read
 * five fields, press one of two buttons, go back to the list. The decision
 * sits directly under the facts it is made from.
 */
export default function LeadDetailsDialog({
  lead,
  onClose,
  onReject,
  onReopen,
  onConvert,
  onViewPatientChart,
  onSuccess,
}: LeadDetailsDialogProps) {
  const missing = missingFields(lead);
  const age = dayjs().diff(dayjs(lead.dob), 'year');

  return (
    <CustomDialog
      title="Lead Details"
      open
      onClose={onClose}
      width="34rem"
      sx={detailsDialogSx}
      actions={
        <>
          <CustomButton variant="outline" size="md" onClick={onClose}>
            Close
          </CustomButton>
          {lead.status === 'converted' && (
            <CustomButton size="md" onClick={() => onViewPatientChart(lead)}>
              View Patient Chart
            </CustomButton>
          )}
          {(lead.status === 'new' || lead.status === 'draft') && (
            <>
              <PermissionGate permission="leads.reject_lead">
                <CustomButton variant="outline" size="md" onClick={() => onReject(lead)}>
                  Reject Lead
                </CustomButton>
              </PermissionGate>
              <PermissionGate permission="leads.convert_lead">
                <CustomButton
                  size="md"
                  icon={<PersonAddAlt1Icon sx={{ fontSize: 16 }} />}
                  onClick={() => onConvert(lead)}
                >
                  Convert to Patient
                </CustomButton>
              </PermissionGate>
            </>
          )}
          {lead.status === 'rejected' && (
            <PermissionGate permission="leads.reject_lead">
              <CustomButton
                variant="outline"
                size="md"
                icon={<RestartAltIcon sx={{ fontSize: 16 }} />}
                onClick={() => onReopen(lead)}
              >
                Reopen Lead
              </CustomButton>
            </PermissionGate>
          )}
        </>
      }
    >
      <Box sx={detailsBodySx}>
        <Box sx={identityRowSx}>
          <UserAvatar firstName={lead.firstName} lastName={lead.lastName} size={40} variant="soft" />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={identityNameSx}>{fullName(lead)}</Typography>
            <Typography sx={identitySubSx}>
              Submitted {formatLeadDate(lead.submittedAt)} · {relativeDays(lead.submittedAt)} ·{' '}
              {lead.source}
            </Typography>
          </Box>
          <LeadStatusChip status={lead.status} />
        </Box>

        {lead.conversion && (
          <Box sx={convertedAlertSx}>
            <CheckIcon sx={{ fontSize: 18, mt: 0.125 }} />
            <Box>
              <Typography sx={convertedTitleSx}>Converted</Typography>
              <Typography sx={convertedSubSx}>
                {lead.conversion.patientName} · MRN {lead.conversion.mrn}
              </Typography>
            </Box>
          </Box>
        )}

        {missing.length > 0 && lead.status !== 'converted' && (
          <Box sx={warningAlertSx}>
            <MaterialSymbol name="warning" size={18} />
            <Box component="span">
              Missing from the submission: {missing.join(', ')}. Worth collecting before
              onboarding.
            </Box>
          </Box>
        )}

        <LeadScreening key={lead.id} lead={lead} onSuccess={onSuccess} />

        <Box>
          <Typography sx={sectionTitleSx}>Contact</Typography>
          <Box sx={contactGridSx}>
            <Box sx={contactCardSx}>
              <LocalPhoneOutlinedIcon sx={contactIconSx} />
              <Fact label="Phone" value={lead.phone ? formatPhone(lead.phone) : notProvided} />
            </Box>
            <Box sx={contactCardSx}>
              <MailOutlineIcon sx={contactIconSx} />
              <Fact label="Email" value={lead.email || notProvided} />
            </Box>
          </Box>
        </Box>

        <Box>
          <Typography sx={sectionTitleSx}>Lead Information</Typography>
          <Box sx={factCardSx}>
            <Fact label="Full Name" value={fullName(lead)} />
            <Fact
              label="Date of Birth"
              value={
                lead.dob ? (
                  <>
                    {formatDob(lead.dob)}{' '}
                    <Box component="span" sx={factSubSx}>
                      ({age} yrs)
                    </Box>
                  </>
                ) : (
                  notProvided
                )
              }
            />
            <Fact label="Submitted" value={formatLeadStamp(lead.submittedAt)} />
            <Fact label="Source" value={lead.source} />
          </Box>
        </Box>

        {lead.rejection && (
          <Box>
            <Typography sx={sectionTitleSx}>Rejection</Typography>
            <Box sx={factCardSx}>
              <Fact label="Reason" value={formatRejection(lead.rejection)} />
              <Fact label="Rejected by" value={lead.rejection.by} />
              <Fact label="Rejected on" value={formatLeadStamp(lead.rejection.at)} />
            </Box>
          </Box>
        )}

        {lead.conversion && (
          <Box>
            <Typography sx={sectionTitleSx}>Conversion</Typography>
            <Box sx={factCardSx}>
              <Fact label="Patient" value={lead.conversion.patientName} />
              <Fact label="MRN" value={lead.conversion.mrn} />
              <Fact label="Converted by" value={lead.conversion.by || '—'} />
              <Fact label="Converted on" value={formatLeadStamp(lead.conversion.at)} />
            </Box>
          </Box>
        )}

      </Box>
    </CustomDialog>
  );
}
