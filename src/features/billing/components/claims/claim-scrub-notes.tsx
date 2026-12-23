import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import type { ScrubProblem } from '../../../../sdk/schemas';
import { scrubFieldLabel } from './claim-editor-schema';
import { SCRUB_TONE } from './claim-editor-styles';

/** One scrub message in its severity's colour, behind its icon. */
function ProblemRow({ problem, fontSize, children }: { problem: ScrubProblem; fontSize: number; children: ReactNode }) {
  return (
    <Box role="note" sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5, color: SCRUB_TONE[problem.severity].text }}>
      <MaterialSymbol name={problem.severity === 'error' ? 'error' : 'warning'} size={16} />
      <Typography sx={{ fontSize, lineHeight: 1.4, color: 'inherit' }}>{children}</Typography>
    </Box>
  );
}

/** The scrub's messages for one field, under it: red stops the submit, amber only warns. */
export function ScrubNotes({ problems }: { problems: readonly ScrubProblem[] }) {
  if (!problems.length) return null;
  return (
    <Box sx={{ mt: 0.75, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {problems.map((problem, index) => <ProblemRow key={index} problem={problem} fontSize={12.5}>{problem.message}</ProblemRow>)}
    </Box>
  );
}

/** Every scrub message at the top of the editor, each named by where it applies. */
export function ScrubSummary({ problems }: { problems: readonly ScrubProblem[] }) {
  if (!problems.length) return null;
  const errors = problems.filter((problem) => problem.severity === 'error').length;
  const tone = SCRUB_TONE[errors ? 'error' : 'warning'];
  return (
    <Box role="status" sx={{ mb: 3, p: 1.5, borderRadius: '8px', border: `1px solid ${tone.border}`, backgroundColor: tone.fill }}>
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: tone.text, mb: 0.75 }}>
        {errors
          ? `${errors} scrub error(s) block submission`
          : `${problems.length} scrub warning(s) — the claim can still be submitted`}
      </Typography>
      {problems.map((problem, index) => (
        <ProblemRow key={index} problem={problem} fontSize={13}>
          <Box component="span" sx={{ fontWeight: 600 }}>{scrubFieldLabel(problem.field)}:</Box> {problem.message}
        </ProblemRow>
      ))}
    </Box>
  );
}
