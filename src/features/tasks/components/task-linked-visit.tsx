import { Box, Typography } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { CardSkeleton, CustomButton, MaterialSymbol } from '../../../components/common';
import { describeApiError } from '../../../lib/api-error';
import { useSchedulingAppointmentsRetrieve } from '../../../sdk/scheduling-appointments';
import { palette } from '../../../theme/palette';
import VisitNoteDocument from '../../encounters/components/visit-note/visit-note-document';
import { useVisitNoteDocument } from '../../encounters/hooks/use-visit-note-document';
import { clinicTime } from '../../schedule/data/clinic-time';
import type { Task } from '../types';
import { factsCardSx, sectionLabelSx } from './task-detail-panel-styles';
import TaskFact from './task-fact';
import { DATETIME_FORMAT } from '../../../lib/formatters';

/** The drafted note's answered sections, as the template lays them out. */
function DraftedNote({ appointmentUuid }: { appointmentUuid: string }) {
  const { appointment, note, facts, isLoading, error } = useVisitNoteDocument(appointmentUuid);
  if (isLoading) return <CardSkeleton fields={6} />;
  if (!appointment || !note.template) {
    return <Typography sx={{ fontSize: 13, color: palette.negative.main }}>{describeApiError(error, 'Could not open the note.')}</Typography>;
  }
  return (
    <Box>
      <Typography sx={sectionLabelSx}>Drafted note · {note.template.title}</Typography>
      <VisitNoteDocument appointment={appointment} template={note.template} values={note.values} facts={facts} embedded />
    </Box>
  );
}

/**
 * What an auto-generated task is about: the visit's booking as a Details-style
 * card with a way into it (the note to sign, or the procedure encounter), and,
 * for a Service Document task, the drafted note itself. Nothing for a task a
 * person sent.
 */
export default function TaskLinkedVisit({ task }: { task: Task }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const uuid = task.appointment?.uuid ?? '';
  const query = useSchedulingAppointmentsRetrieve(uuid, { query: { enabled: Boolean(uuid) } });
  if (!task.appointment) return null;
  const appointment = query.data?.data ?? null;
  const procedure = task.appointment.care_type === 'procedure';
  // The consent is signed at check-in, before the encounter exists — not the encounter's own consent.
  const target = task.type_name === 'Procedure Consent Sign'
    ? { path: `/schedule/check-in/${uuid}`, label: 'Open consent form' }
    : procedure
      ? { path: `/encounters/${uuid}`, label: 'Open encounter' }
      : { path: `/encounters/visit/${uuid}`, label: 'Open note' };
  const open = () => navigate(target.path, { state: { from: pathname + search } });

  return (
    <>
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography sx={{ ...sectionLabelSx, mb: 0, flex: 1 }}>Appointment</Typography>
          <CustomButton variant="outline" size="sm" icon={<MaterialSymbol name="north_east" size={16} />} onClick={open}>
            {target.label}
          </CustomButton>
        </Box>
        {query.isPending ? <CardSkeleton fields={4} /> : (
          <Box sx={factsCardSx}>
            <TaskFact label="Service">{appointment?.appointment_type?.name}</TaskFact>
            <TaskFact label="Date & time">
              {appointment && clinicTime(appointment.start_datetime, appointment.timezone).format(DATETIME_FORMAT)}
            </TaskFact>
            <TaskFact label="Provider">{appointment?.provider.name}</TaskFact>
            <TaskFact label="Location">{appointment?.location?.name}</TaskFact>
            <TaskFact label="Reason">{appointment?.reason || null}</TaskFact>
          </Box>
        )}
      </Box>
      {!procedure && task.task_type === 'service_document' && <DraftedNote appointmentUuid={uuid} />}
    </>
  );
}
