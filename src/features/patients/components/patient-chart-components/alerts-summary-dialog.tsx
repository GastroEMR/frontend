import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import { CustomButton, CustomDialog, MaterialSymbol } from '../../../../components/common';
import { PRIORITY_TONE, type AlertPriority } from '../../constants/patient-chart-constants';
import type { AlertNoteRow, AllergyRow, DiagnosisRow } from '../../types';
import PatientToneChip from '../patient-add-components/patient-tone-chip';
import {
  alertBodySx,
  alertCardSx,
  alertHeadSx,
  alertListSx,
  alertMetaSx,
  alertWhereSx,
  clinicalCardSx,
  footerSx,
  ledeSx,
  priorityIconSx,
  sectionTitleSx,
  summaryBodySx,
} from './alerts-summary-dialog-styles';

interface AlertsSummaryDialogProps {
  /** The chart's active alert notes, High → Medium → Low. */
  alerts: AlertNoteRow[];
  /** The patient's active allergies and active problems (KAN-109 AC1). */
  allergies: AllergyRow[];
  problems: DiagnosisRow[];
  onClose: () => void;
  /** "Review in chart" — lands on Notes, where alert notes are maintained. */
  onReview: () => void;
}

/** One glyph per priority, in the rail's colour — colour alone would not carry it. */
const PRIORITY_ICON: Record<AlertPriority, ReactNode> = {
  High: <ErrorOutlineIcon sx={priorityIconSx('High')} />,
  Medium: <WarningAmberOutlinedIcon sx={priorityIconSx('Medium')} />,
  Low: <InfoOutlinedIcon sx={priorityIconSx('Low')} />,
};

/** The glyph that says at which desk an alert shows. */
const VISIBLE_AT_ICON: Record<string, ReactNode> = {
  Scheduling: <CalendarTodayOutlinedIcon sx={{ fontSize: 14 }} />,
  'Check-In': <MaterialSymbol name="how_to_reg" size={14} />,
  Encounter: <MaterialSymbol name="stethoscope" size={14} />,
  Billing: <AttachMoneyIcon sx={{ fontSize: 14 }} />,
};

const plural = (count: number, noun: string, nouns = `${noun}s`) => `${count} ${count === 1 ? noun : nouns}`;

/**
 * The digest shown on entering a chart: the active allergies and problems,
 * then the active alert notes, most urgent first.
 */
export default function AlertsSummaryDialog({ alerts, allergies, problems, onClose, onReview }: AlertsSummaryDialogProps) {
  const highCount = alerts.filter((alert) => alert.priority === 'High').length;

  return (
    <CustomDialog title="Alerts" open onClose={onClose} width="35rem">
      <Box sx={summaryBodySx}>
        <Typography sx={ledeSx}>
          <ErrorOutlineIcon sx={priorityIconSx('High')} />
          {[
            allergies.length > 0 && plural(allergies.length, 'allergy', 'allergies'),
            problems.length > 0 && plural(problems.length, 'active problem'),
            alerts.length > 0 && `${plural(highCount, 'high-priority alert')} of ${plural(alerts.length, 'active alert')}`,
          ]
            .filter(Boolean)
            .join(' · ')}
          .
        </Typography>

        <Box sx={alertListSx}>
          {allergies.length > 0 && <Typography sx={sectionTitleSx}>Allergies</Typography>}
          {allergies.map((allergy) => (
            <Box key={allergy.uuid} sx={clinicalCardSx}>
              <Typography sx={alertBodySx}>{allergy.allergen}</Typography>
              <Typography sx={alertMetaSx}>
                {[allergy.type, allergy.severity, allergy.reaction].filter(Boolean).join(' · ')}
              </Typography>
            </Box>
          ))}

          {problems.length > 0 && <Typography sx={sectionTitleSx}>Active problems</Typography>}
          {problems.map((problem) => (
            <Box key={problem.uuid} sx={clinicalCardSx}>
              <Typography sx={alertBodySx}>
                {problem.code} — {problem.description}
              </Typography>
              {problem.type && <Typography sx={alertMetaSx}>{problem.type}</Typography>}
            </Box>
          ))}

          {alerts.length > 0 && (allergies.length > 0 || problems.length > 0) && (
            <Typography sx={sectionTitleSx}>Alert notes</Typography>
          )}
          {alerts.map((alert) => (
            <Box key={alert.uuid} sx={alertCardSx(alert.priority)}>
              <Box sx={alertHeadSx}>
                {PRIORITY_ICON[alert.priority]}
                <PatientToneChip label={`${alert.priority} priority`} tone={PRIORITY_TONE[alert.priority]} />
                <Typography sx={alertWhereSx}>
                  {VISIBLE_AT_ICON[alert.visibleAt]}
                  {alert.visibleAt}
                </Typography>
              </Box>
              <Typography sx={alertBodySx}>{alert.text}</Typography>
              <Typography sx={alertMetaSx}>
                {alert.author} · {alert.date}
              </Typography>
            </Box>
          ))}
        </Box>

        <Box sx={footerSx}>
          <CustomButton
            variant="outline"
            size="sm"
            icon={<MaterialSymbol name="stethoscope" size={16} />}
            onClick={onReview}
          >
            Review in chart
          </CustomButton>
          <CustomButton size="sm" onClick={onClose}>
            Got it
          </CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
