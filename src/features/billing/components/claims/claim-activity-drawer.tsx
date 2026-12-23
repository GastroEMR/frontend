import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Skeleton, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { CustomDrawer, LookupDeniedHint, MaterialSymbol } from '../../../../components/common';
import { formatDate, formatDateTime } from '../../../../lib/formatters';
import type { ClaimDetail, ClaimEvent, ClaimStatusEnum } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useClaimInvoices } from '../../hooks/use-claims';
import { LinkText, StatusChip } from '../billing-cells';
import { asStrings, money } from '../billing-format';
import { INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE, INVOICE_TYPE_LABEL } from '../invoice/invoice-data';
import { mutedTextSx } from './claim-editor-styles';
import { CLAIM_EVENT_LABEL, CLAIM_STAGES, CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE, claimProgress, eventsByAttempt, eventsByStage } from './claims-data';

const statusLabel = (status: string) => CLAIM_STATUS_LABEL[status as ClaimStatusEnum] ?? status;
const LAST = CLAIM_STAGES.length - 1;
/** Submitted, Clearing House, Payer: the stages only a claim that was sent goes through. */
const SENDING_STAGES = [CLAIM_STAGES.indexOf('Submitted'), CLAIM_STAGES.indexOf('Clearing House'), CLAIM_STAGES.indexOf('Payer')];

/**
 * Claim Activity: a tab on the page's right edge opens a drawer with where the claim stands, the patient
 * invoices it led to, and its road top to bottom (Created → … → Closed) — each stage opening onto the
 * activity that happened there: scrubs, sends, clearing-house and payer answers, ERAs, posts, notes.
 */
export default function ClaimActivityDrawer({ claim }: { claim: ClaimDetail }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Box
        component="button"
        type="button"
        aria-label="Open claim activity"
        onClick={() => setOpen(true)}
        sx={{
          position: 'fixed', right: 0, top: '40%', zIndex: (theme) => theme.zIndex.appBar - 1,
          display: 'flex', alignItems: 'center', gap: 0.75, px: 0.75, py: 1.5, border: 0, cursor: 'pointer',
          borderRadius: '8px 0 0 8px', backgroundColor: palette.primary.main, color: palette.common.white,
          writingMode: 'vertical-rl', fontSize: 13, fontWeight: 600, fontFamily: 'inherit',
          '&:hover': { backgroundColor: palette.primary.dark },
        }}
      >
        <MaterialSymbol name="schedule" size={16} />
        Claim Activity
      </Box>
      <CustomDrawer open={open} title={`Claim Activity — ${claim.claim_number ?? 'New claim'}`} onClose={() => setOpen(false)} closeOnBackdropClick>
        {open && <ActivityBody claim={claim} />}
      </CustomDrawer>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section" sx={{ mb: 3 }}>
      <Typography component="h3" sx={{ fontSize: 13, fontWeight: 600, color: palette.neutral['60'], textTransform: 'uppercase', letterSpacing: 0.4, mb: 1.25 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function ActivityBody({ claim }: { claim: ClaimDetail }) {
  const { step, stuck } = claimProgress(claim.status);
  const latest = claim.events[0];
  return (
    <Box>
      <Box sx={{ p: 2, mb: 3, borderRadius: '12px', backgroundColor: stuck ? palette.negative['05'] : palette.secondary['10'] }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <StatusChip label={statusLabel(claim.status)} tones={CLAIM_STATUS_TONE} />
          <Typography sx={{ fontSize: 13, color: palette.neutral['60'] }}>
            Stage {step + 1} of {CLAIM_STAGES.length} · {CLAIM_STAGES[step]}
          </Typography>
        </Box>
        {latest ? (
          <>
            <Typography sx={{ fontSize: 12, color: palette.neutral['60'], mt: 1.25 }}>
              Latest update · {formatDateTime(latest.occurred_at)}
            </Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{CLAIM_EVENT_LABEL[latest.kind] ?? latest.kind}</Typography>
            {latest.message && <Typography sx={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>{latest.message}</Typography>}
          </>
        ) : <Typography sx={{ ...mutedTextSx, mt: 1 }}>No activity yet.</Typography>}
      </Box>

      <Section title="Invoices"><Invoices claim={claim.uuid} /></Section>
      <Section title={`Submission Attempts & Activity (${claim.events.length})`}><Attempts claim={claim} /></Section>
    </Box>
  );
}

/** Where an earlier attempt ended: the clearing house's or payer's last word on it. */
const outcomeOf = (chronological: readonly ClaimEvent[]) => {
  const said = [...chronological].reverse();
  return (said.find((event) => ANSWER_KINDS.includes(event.kind) && event.status && event.status !== 'submitted')
    ?? said.find((event) => event.status))?.status as ClaimStatusEnum | undefined;
};
const ANSWER_KINDS = ['clearinghouse', 'payer', 'era', 'posted'];

/**
 * Each submission attempt in its own block, newest on top and open: when it was sent (or not yet), how it
 * ended, and its own stages with the activity at each — so a resend after a rejection never mixes with it.
 */
function Attempts({ claim }: { claim: ClaimDetail }) {
  const attempts = eventsByAttempt(claim.events);
  const last = attempts.length - 1;
  const [open, setOpen] = useState<number[]>([last]);
  const toggle = (index: number) => setOpen((now) => (now.includes(index) ? now.filter((i) => i !== index) : [...now, index]));
  if (!claim.events.length) return <Typography sx={mutedTextSx}>No activity yet.</Typography>;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {attempts.map((events, index) => ({ events, index })).reverse().map(({ events, index }) => {
        const status = index === last ? claim.status : outcomeOf(events) ?? claim.status;
        const sent = events.find((event) => event.kind === 'submitted');
        const isOpen = open.includes(index);
        const stuck = claimProgress(status).stuck;
        return (
          <Box key={index} component="section" sx={{ borderRadius: '10px', border: `1px solid ${stuck ? palette.negative['30'] : palette.neutral['10']}`, overflow: 'hidden' }}>
            <Box
              component="button"
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(index)}
              sx={{
                display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, width: '100%', px: 1.5, py: 1.25, border: 0, cursor: 'pointer',
                fontFamily: 'inherit', textAlign: 'left', backgroundColor: stuck ? palette.negative['05'] : palette.secondary['10'],
              }}
            >
              <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Attempt {index + 1}{index === last ? ' · Latest' : ''}</Typography>
              <StatusChip label={statusLabel(status)} tones={CLAIM_STATUS_TONE} />
              <Typography component="span" sx={{ fontSize: 12, color: palette.neutral['60'], ml: 'auto' }}>
                {sent ? `Sent ${formatDateTime(sent.occurred_at)}` : 'Not sent yet'} · {events.length} {events.length === 1 ? 'activity' : 'activities'}
              </Typography>
              <ExpandMoreIcon sx={{ fontSize: 20, color: palette.neutral['60'], transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }} />
            </Box>
            {isOpen && (
              <Box sx={{ px: 1.5, pt: 1.5 }}>
                <Road events={[...events].reverse()} status={status} showFuture={index === last} sent={claim.submission_count > 0} />
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

/** One attempt's stages top to bottom; a stage with activity opens onto it, the attempt's current one open to start. */
function Road({ events: newestFirst, status, showFuture, sent }: { events: readonly ClaimEvent[]; status: ClaimStatusEnum; showFuture: boolean; sent: boolean }) {
  const { step, stuck } = claimProgress(status);
  const stages = eventsByStage(newestFirst, status);
  const shown = showFuture ? CLAIM_STAGES.length : step + 1;
  const [expanded, setExpanded] = useState<number[]>([step]);
  const toggle = (index: number) => setExpanded((open) => (open.includes(index) ? open.filter((i) => i !== index) : [...open, index]));

  return (
    <Box component="ol" aria-label="Claim progress" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {CLAIM_STAGES.slice(0, shown).map((stage, index) => {
        const events = stages[index];
        // A claim never sent (closed by a paper EOB keyed in) passed Submitted / Clearing House / Payer without them.
        const skipped = !sent && SENDING_STAGES.includes(index) && index < step && events.length === 0;
        const done = !skipped && (index < step || (index === LAST && step === LAST));
        const current = index === step && !done;
        const color = current && stuck ? palette.negative.main : done || current ? palette.primary.main : palette.neutral['30'];
        const isOpen = expanded.includes(index) && events.length > 0;
        const header = (
          <>
            <Typography sx={{ fontSize: 14, fontWeight: current ? 700 : 600, color: done || current ? palette.text.primary : palette.neutral['40'] }}>
              {stage}
            </Typography>
            {skipped && <Typography component="span" sx={{ fontSize: 12, color: palette.neutral['60'] }}>Skipped — never sent</Typography>}
            {current && <StatusChip label={statusLabel(status)} tones={CLAIM_STATUS_TONE} />}
            {events.length > 0 && (
              <Typography component="span" sx={{ fontSize: 12, color: palette.neutral['60'], ml: 'auto' }}>
                {events.length} {events.length === 1 ? 'activity' : 'activities'}
              </Typography>
            )}
            {events.length > 0 && (
              <ExpandMoreIcon sx={{ fontSize: 20, color: palette.neutral['60'], transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }} />
            )}
          </>
        );
        return (
          <Box component="li" key={stage} aria-current={current ? 'step' : undefined} sx={{ display: 'flex', gap: 1.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
              <Box sx={{
                width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', mt: 0.75,
                border: `2px solid ${color}`, backgroundColor: done ? color : palette.common.white,
                boxShadow: current ? `0 0 0 4px ${stuck ? palette.negative['05'] : palette.secondary['10']}` : 'none',
              }}>
                {done && <CheckIcon sx={{ fontSize: 15, color: palette.common.white }} />}
                {current && <Box sx={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: color }} />}
              </Box>
              {index < shown - 1 && <Box sx={{ width: 2, flex: 1, minHeight: 16, backgroundColor: index < step ? palette.primary.main : palette.neutral['10'] }} />}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0, pb: 1.5 }}>
              {events.length ? (
                <Box
                  component="button"
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(index)}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 1, width: '100%', minHeight: 38, px: 1, mx: -1, border: 0,
                    borderRadius: '8px', backgroundColor: 'transparent', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                    '&:hover': { backgroundColor: palette.neutral['05'] },
                  }}
                >
                  {header}
                </Box>
              ) : (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 38 }}>{header}</Box>
              )}
              {isOpen && (
                <Box component="ol" aria-label={`${stage} activity`} sx={{ listStyle: 'none', m: 0, p: 0, mt: 0.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {events.map((event) => <ActivityCard key={event.uuid} event={event} />)}
                </Box>
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/** One activity: what happened and when, the status it left the claim in, who or what said it. */
function ActivityCard({ event }: { event: ClaimEvent }) {
  const codes = asStrings(event.codes);
  const by = [event.actor_name, event.source].filter(Boolean).join(' · ');
  return (
    <Box component="li" sx={{ p: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.common.white }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{CLAIM_EVENT_LABEL[event.kind] ?? event.kind}</Typography>
        {event.status && <StatusChip label={statusLabel(event.status)} tones={CLAIM_STATUS_TONE} />}
        <Typography sx={{ ...mutedTextSx, fontSize: 12, ml: 'auto' }}>{formatDateTime(event.occurred_at)}</Typography>
      </Box>
      {event.message && <Typography sx={{ fontSize: 13, mt: 0.5, overflowWrap: 'anywhere' }}>{event.message}</Typography>}
      {by && <Typography sx={{ ...mutedTextSx, fontSize: 12, mt: 0.5 }}>{by}</Typography>}
      {codes.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
          {codes.map((code, i) => (
            <Box key={`${code}-${i}`} component="span" sx={{ px: 0.75, py: 0.25, borderRadius: '6px', fontSize: 11.5, fontWeight: 600, backgroundColor: palette.neutral['05'], color: palette.neutral['80'] }}>
              {code}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** The claim's patient invoices: number (opens it), type, date, total, balance and status. */
function Invoices({ claim }: { claim: string }) {
  const navigate = useNavigate();
  const { invoices, isLoading, denied } = useClaimInvoices(claim, true);
  if (isLoading) return <Skeleton variant="rounded" height={64} />;
  if (denied) return <LookupDeniedHint thing="this claim's invoices" />;
  if (!invoices.length) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, borderRadius: '8px', border: `1px dashed ${palette.neutral['20']}` }}>
        <MaterialSymbol name="description" size={18} sx={{ color: palette.neutral['40'] }} />
        <Typography sx={mutedTextSx}>No invoice for this claim yet.</Typography>
      </Box>
    );
  }
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
      {invoices.map((invoice) => (
        <Box component="li" key={invoice.uuid} sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, p: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}` }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <LinkText onClick={() => navigate(`/billing/invoices/${invoice.uuid}`)}>{invoice.invoice_number}</LinkText>
            <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>{INVOICE_TYPE_LABEL[invoice.invoice_type]} · {formatDate(invoice.invoice_date)}</Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography sx={{ fontSize: 13.5, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{money(invoice.total, { symbol: true })}</Typography>
            <Typography sx={{ ...mutedTextSx, fontSize: 12 }}>Balance {money(invoice.balance, { symbol: true })}</Typography>
          </Box>
          <StatusChip label={INVOICE_STATUS_LABEL[invoice.status]} tones={INVOICE_STATUS_TONE} />
        </Box>
      ))}
    </Box>
  );
}
