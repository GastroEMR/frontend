import { useEffect, useEffectEvent, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../components/common';
import { progressSx, quietSx, spinnerSx, titleSx, workStepsSx } from './referral-fax-agent-styles';

/** Long enough to see the last step ticked before the result takes its place. */
const LAST_LOOK = 400;

/**
 * An agent at work: its steps ticked off one by one, then `onDone`. The timing
 * is simulated, like the agents. Save what staff decided before showing this,
 * not in `onDone`: leaving the screen stops it.
 */
export default function AgentWorking({ title, steps, pace = 700, onDone }: {
  title: string;
  steps: string[];
  /** Milliseconds per step. */
  pace?: number;
  onDone: () => void;
}) {
  const [done, setDone] = useState(0);
  const finish = useEffectEvent(onDone);
  const running = done < steps.length;

  useEffect(() => {
    const timer = setTimeout(() => (running ? setDone(done + 1) : finish()), running ? pace : LAST_LOOK);
    return () => clearTimeout(timer);
  }, [done, running, pace]);

  return (
    <>
      <div>
        <Typography component="h4" sx={titleSx}>{title}</Typography>
        <Typography role="status" sx={quietSx}>{running ? `Step ${done + 1} of ${steps.length}` : 'Done'}</Typography>
      </div>
      <Box sx={progressSx(done / steps.length)} aria-hidden />
      <Box component="ul" sx={workStepsSx}>
        {steps.map((step, i) => (
          <li key={step} data-pending={i > done || undefined}>
            {i < done ? <MaterialSymbol name="check_circle" size={16} /> : <Box component="span" sx={i === done ? spinnerSx : undefined} />}
            <span>{step}</span>
          </li>
        ))}
      </Box>
    </>
  );
}
