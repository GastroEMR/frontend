import { Box } from '@mui/material';
import type { TaskPriorityEnum } from '../../../sdk/schemas';
import SettingsToneChip from '../../settings/components/settings-tone-chip';
import { TASK_PRIORITY_META } from '../constants/tasks-constants';

/** The one priority pill — list, pane and form all read it from here. */
export default function TaskPriorityChip({ priority, outlined = false }: { priority: TaskPriorityEnum; outlined?: boolean }) {
  const { label, tone } = TASK_PRIORITY_META[priority];
  return <SettingsToneChip label={label} tone={tone} outlined={outlined} />;
}

const LEVELS: readonly TaskPriorityEnum[] = ['low', 'medium', 'high'];

/** The form's picker: the same three chips, the chosen one filled, the rest outlined. */
export function TaskPriorityPicker({ value, onChange, disabled }: { value: string; onChange: (next: TaskPriorityEnum) => void; disabled?: boolean }) {
  return (
    <Box role="radiogroup" aria-label="Priority" sx={{ display: 'flex', gap: 1, alignItems: 'center', minHeight: 40 }}>
      {LEVELS.map((level) => (
        <Box
          key={level}
          component="button"
          type="button"
          role="radio"
          aria-checked={value === level}
          disabled={disabled}
          onClick={() => onChange(level)}
          sx={{
            background: 'none',
            border: 0,
            p: 0,
            cursor: disabled ? 'default' : 'pointer',
            opacity: value && value !== level ? 0.75 : 1,
            '& > span': { fontSize: 13, px: 1.5, py: 0.5 },
            '&:focus-visible > span': { outline: '2px solid currentColor', outlineOffset: 2 },
          }}
        >
          <TaskPriorityChip priority={level} outlined={value !== level} />
        </Box>
      ))}
    </Box>
  );
}
