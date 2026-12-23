import { Box } from '@mui/material';
import { TaskWorkspace } from '../../../tasks';
import type { ChartPatient } from '../../types';
import { ModuleFrame } from './chart-primitives';
import { chartTableSx } from './patient-chart-styles';

/**
 * Tasks: the Task Management workspace (tasks and recalls — view, add, edit,
 * complete, reassign, letters) narrowed to this patient, in the
 * chart's own module frame like every other section.
 */
export default function TasksModule({ patient }: { patient: ChartPatient }) {
  return (
    <TaskWorkspace
      patient={{ key: patient.uuid, value: `${patient.fullName} — MRN ${patient.mrn}` }}
      frame={({ tabs, actions, body }) => (
        <ModuleFrame title="Tasks" hideTitle fillRow tabs={tabs} actions={actions}>
          <Box sx={chartTableSx}>{body}</Box>
        </ModuleFrame>
      )}
    />
  );
}
