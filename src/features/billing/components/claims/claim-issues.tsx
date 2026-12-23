import { Box, Typography } from '@mui/material';
import { MaterialSymbol } from '../../../../components/common';
import { formatDateTime } from '../../../../lib/formatters';
import type { ClaimDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { SCRUB_TONE } from './claim-editor-styles';
import { claimIssues, ISSUE_SECTION_LABEL, type IssueKind, type IssueSection } from './claim-issues-data';


const TITLE: Record<IssueKind, string> = {
  ch_rejected: 'Rejected by the clearing house',
  ch_warnings: 'Warnings from the clearing house',
  rejected: 'Rejected by the payer',
  denied: 'Denied by the payer',
  partially_denied: 'Some lines were denied by the payer',
};

const NEXT_STEP: Record<IssueKind, string> = {
  ch_rejected: 'Edit the claim, fix the points below, then Save & Scrub and submit it again.',
  ch_warnings: 'The clearing house accepted this claim but may have held it, and it may already be with the payer. To fix these points, use Edit and resubmit in the claims list.',
  rejected: 'Fix the points below and send a corrected claim (Correct, from the claims list).',
  denied: 'Correct the claim or appeal it from the claims list. The denied amount stays open in A/R until then.',
  partially_denied: 'The rest was paid. Correct or appeal these lines; their amount stays open in A/R until then.',
};

/** Scrolls to a section of the claim page and flashes its outline. */
function goToSection(section: IssueSection, tone: typeof SCRUB_TONE.error) {
  const target = document.getElementById(section);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.animate?.(
    [{ boxShadow: `0 0 0 4px ${tone.border}` }, { boxShadow: '0 0 0 0 transparent' }],
    { duration: 1800, easing: 'ease-out' },
  );
}

/**
 * The claim's rejection or denial in a red box at the top of the page: who turned it away and when,
 * each issue as a bullet with its codes and a link to the section to fix, then the next step.
 */
export default function ClaimIssuesBox({ claim }: { claim: ClaimDetail }) {
  const found = claimIssues(claim);
  if (!found) return null;
  const { kind, issues, at, source } = found;
  const tone = kind === 'ch_warnings' ? SCRUB_TONE.warning : SCRUB_TONE.error;
  return (
    <Box role="alert" sx={{ mb: 3, borderRadius: '10px', border: `1px solid ${tone.border}`, backgroundColor: tone.fill, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.25, borderBottom: `1px solid ${tone.border}`, color: tone.text }}>
        <MaterialSymbol name={kind === 'ch_warnings' ? 'warning' : 'error'} size={20} />
        <Typography component="h2" sx={{ fontSize: 15, fontWeight: 700, color: 'inherit' }}>{TITLE[kind]}</Typography>
        {(source || at) && (
          <Typography sx={{ fontSize: 12.5, color: 'inherit', opacity: 0.85, ml: 'auto' }}>
            {[source, at && formatDateTime(at)].filter(Boolean).join(' · ')}
          </Typography>
        )}
      </Box>

      <Box sx={{ px: 2, py: 1.5 }}>
        {issues.length ? (
          <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25, color: tone.text }}>
            {issues.map((issue, index) => (
              <Box component="li" key={index} sx={{ '&::marker': { color: tone.text } }}>
                <Typography sx={{ fontSize: 14, fontWeight: 500, color: palette.text.primary, overflowWrap: 'anywhere' }}>{issue.message}</Typography>
                {(issue.codes.length > 0 || issue.section) && (
                  <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, mt: 0.5 }}>
                    {issue.codes.map((code, i) => (
                      <Box key={`${code}-${i}`} component="span" sx={{ px: 0.75, py: 0.125, borderRadius: '6px', fontSize: 11.5, fontWeight: 700, color: tone.text, border: `1px solid ${tone.border}`, backgroundColor: palette.common.white }}>
                        {code}
                      </Box>
                    ))}
                    {issue.section && (
                      <Box
                        component="button"
                        type="button"
                        onClick={() => goToSection(issue.section!, tone)}
                        sx={{
                          display: 'inline-flex', alignItems: 'center', gap: 0.25, p: 0, border: 0, background: 'none', cursor: 'pointer',
                          fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, color: tone.text, textDecoration: 'underline',
                        }}
                      >
                        <MaterialSymbol name="chevron_right" size={14} />
                        Go to {ISSUE_SECTION_LABEL[issue.section]}
                      </Box>
                    )}
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        ) : (
          <Typography sx={{ fontSize: 14, color: palette.text.primary }}>No reason was given. Open Claim Activity for the full answer.</Typography>
        )}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, px: 2, py: 1, backgroundColor: palette.common.white, borderTop: `1px solid ${tone.border}` }}>
        <MaterialSymbol name="info" size={16} sx={{ color: palette.neutral['60'], mt: 0.25 }} />
        <Typography sx={{ fontSize: 13, color: palette.neutral['70'] }}>{NEXT_STEP[kind]}</Typography>
      </Box>
    </Box>
  );
}
