import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, IconButton, Tooltip, Typography, useMediaQuery, type Theme } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import {
  CardSkeleton, CustomAutoComplete, CustomButton, CustomCheckbox, DataTable, EdgeScroller, LookupDeniedHint, MaterialSymbol,
  PillTabs, StatTiles, type DataTableColumn, type MaterialSymbolName, type StatTile,
} from '../../../../components/common';
import { formatDate, formatMoney } from '../../../../lib/formatters';
import type { ClaimStatusEnum, RemitAdjustment, RemitClaim, RemitDetail } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCan } from '../../../auth/hooks/use-permissions';
import AppealDialog from '../appeals/appeal-dialog';
import { downloadRemitEra, openRemitPdf, useClaimSearch, useRemitDetail } from '../../hooks/use-remits';
import { ClippedText, LinkText, StatusChip } from '../billing-cells';
import { apiMessage, DASH, money, numericCellSx, runWrite, secondaryTextSx } from '../billing-format';
import { CLAIM_STATUS_LABEL, CLAIM_STATUS_TONE } from '../claims/claims-data';
import { cardSx, subSectionSx, subSectionTitleSx } from '../claims/claim-editor-styles';
import {
  adjustmentsOf, CARC, claimTotals, DENIED_STATUS, GROUP_LABEL, inTab, isDenial, lineTotals, maskAccount, remitSummary,
  type ClaimTab,
} from './remit-summary';
import DeleteRemitConfirm from './delete-remit-confirm';
import PostRemitDialog from './post-remit-dialog';
import {
  PAYMENT_METHOD_LABEL, REMIT_OUTCOME_LABEL, REMIT_OUTCOME_TONE, REMIT_SOURCE_LABEL, REMIT_SOURCE_TONE,
  eraControlNumber,
} from './remits-data';

const usd = (value: number) => formatMoney(value, { symbol: true });

/** A remit claim's state: posted, ours to post (our claim's status), flagged, or a claim we never sent. */
const STATE_TONE = { ...CLAIM_STATUS_TONE, Posted: 'success', 'Needs Review': 'caution', 'Submitted Outside': 'info' } as const;
const stateOf = (rc: RemitClaim) => (rc.posted_at ? 'Posted'
  : !rc.claim ? 'Submitted Outside'
    : rc.needs_review ? 'Needs Review'
      : CLAIM_STATUS_LABEL[rc.claim.status as ClaimStatusEnum] ?? rc.claim.status);

/**
 * Remit Details (W11) — one ERA on its own page: what the check paid and whether it balances to its claims,
 * the payment and its bank trail, then each claim with its service lines and adjustments one click down.
 * Post Remit posts every matched claim by the rules; a claim's Post ERA opens the reviewed post; its status
 * menu marks it reviewed or appeals it. A claim we never sent is matched by hand.
 */
export default function RemitDetails({ uuid, success, error }: {
  uuid: string;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const navigate = useNavigate();
  const { remit, isLoading, isError, post, update } = useRemitDetail(uuid);
  const [appealing, setAppealing] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [tab, setTab] = useState<ClaimTab>('all');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [eraLoading, setEraLoading] = useState(false);
  const [posting, setPosting] = useState(false);
  // Delete Remit: a remit keyed in by mistake, by whoever may add one.
  const canDelete = useCan('billing.upload_remit');
  const [deleting, setDeleting] = useState(false);
  // Claims ticked for a combined post; none ticked posts every matched claim.
  const [picked, setPicked] = useState<string[]>([]);
  const back = () => navigate('/billing?tab=remits');
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  // Phones: the header's buttons in the small size, so they fit one right-aligned row.
  const headSize = phone ? 'sm' : 'md';

  if (isLoading) return <><Header onBack={back} /><CardSkeleton fields={8} /></>;
  if (isError || !remit) {
    return (
      <>
        <Header onBack={back} />
        <Typography sx={{ ...secondaryTextSx, fontSize: 13 }}>This remit could not be loaded. Go back and try again.</Typography>
      </>
    );
  }

  /** Runs one write and toasts what happened. */
  const run = (write: () => Promise<unknown>, done: string) => runWrite(() => write().then(() => done), success, error);

  const downloadEra = async () => {
    setEraLoading(true);
    try {
      await downloadRemitEra(uuid, remit.check_number);
    } catch (e) {
      error(apiMessage(e));
    } finally {
      setEraLoading(false);
    }
  };

  const viewPdf = async () => {
    setPdfLoading(true);
    try {
      await openRemitPdf(uuid);
    } catch (e) {
      error(apiMessage(e));
    } finally {
      setPdfLoading(false);
    }
  };

  const busy = post.isPending || update.isPending;
  // A remit kept here (keyed in, or an 835 read into Add Remit) has a document only once its scanned EOB is
  // uploaded; one Claim.MD sent always has Claim.MD's PDF. Told by the ERA id: an 835 read here shows as EDI Upload.
  const manual = !remit.claimmd_era_id;
  const postable = remit.claims.filter((rc) => rc.claim && !rc.posted_at);
  const chosen = postable.filter((rc) => picked.includes(rc.uuid));
  const toPost = chosen.length ? chosen : postable;
  const summary = remitSummary(remit);
  const rows = remit.claims.filter((rc) => inTab(rc, tab));
  const toggle = (key: string) => setExpanded((open) => (open.includes(key) ? open.filter((k) => k !== key) : [...open, key]));
  const allOpen = rows.length > 0 && rows.every((rc) => expanded.includes(rc.uuid));
  const postOne = (rc: RemitClaim) => navigate(`/billing/remits/${uuid}/claims/${rc.uuid}/post`);

  const tabs = ([
    ['all', 'All'], ['to_post', 'To Post'], ['review', 'Needs Review'], ['denied', 'Denied'], ['posted', 'Posted'],
  ] as const).map(([value, label]) => ({ value, label: `${label} (${remit.claims.filter((rc) => inTab(rc, value)).length})` }));

  /** A remit claim's verbs: mark a flagged claim reviewed, appeal a denial, post or match. */
  const actionsOf = (rc: RemitClaim) => [
    rc.needs_review && {
      label: 'Mark reviewed', disabled: busy,
      onClick: () => void run(() => update.mutateAsync({ uuid, claimUuid: rc.uuid, data: { needs_review: false } }), 'Marked reviewed.'),
    },
    rc.claim && rc.status_code === DENIED_STATUS && { label: 'Appeal', disabled: busy, onClick: () => setAppealing(rc.claim!.uuid) },
    rc.claim && !rc.posted_at && { label: 'Post ERA', disabled: busy, primary: true, onClick: () => postOne(rc) },
    !rc.claim && !rc.posted_at && { label: 'Match', onClick: () => !expanded.includes(rc.uuid) && toggle(rc.uuid) },
  ].filter((verb) => !!verb) as ClaimVerb[];

  const tickable = rows.filter((rc) => rc.claim && !rc.posted_at).map((rc) => rc.uuid);
  const allPicked = tickable.length > 0 && tickable.every((id) => picked.includes(id));
  const allColumns: DataTableColumn<RemitClaim>[] = [
    {
      id: 'select', width: 48,
      label: (
        <CustomCheckbox
          showText={false}
          aria-label="Select all claims to post"
          checked={allPicked}
          indeterminate={!allPicked && tickable.some((id) => picked.includes(id))}
          disabled={!tickable.length}
          onChange={() => setPicked(allPicked ? picked.filter((id) => !tickable.includes(id)) : [...new Set([...picked, ...tickable])])}
        />
      ),
      // A posted or unmatched claim has nothing to post, so no checkbox.
      render: (rc) => (rc.claim && !rc.posted_at ? (
        <CustomCheckbox
          showText={false}
          aria-label={`Select ${rc.claim.claim_number}`}
          checked={picked.includes(rc.uuid)}
          onChange={() => setPicked(picked.includes(rc.uuid) ? picked.filter((id) => id !== rc.uuid) : [...picked, rc.uuid])}
        />
      ) : null),
    },
    {
      id: 'expand', label: '', width: 48,
      render: (rc) => (
        <CustomButton
          variant="text"
          size="sm"
          aria-label={expanded.includes(rc.uuid) ? 'Hide service lines' : 'Show service lines'}
          icon={<MaterialSymbol name="chevron_right" size={18} sx={{ transform: expanded.includes(rc.uuid) ? 'rotate(90deg)' : 'none', transition: 'transform 150ms' }} />}
          onClick={() => toggle(rc.uuid)}
        />
      ),
    },
    {
      id: 'claim', label: 'Claim', width: 190, cellSx: { maxWidth: 0 },
      render: (rc) => (
        <Box sx={{ minWidth: 0 }}>
          {rc.claim
            ? <LinkText onClick={() => navigate(`/billing/claims/${rc.claim!.uuid}`)}>{rc.claim.claim_number}</LinkText>
            : <Typography sx={{ fontSize: 14 }}>{rc.pcn || DASH}</Typography>}
          <ClippedText text={rc.claim?.patient_name || rc.patient_name || DASH} />
        </Box>
      ),
    },
    {
      id: 'icn', label: 'Payer Claim ID', width: 160,
      render: (rc) => (
        <Box>
          <Typography sx={{ fontSize: 14 }}>{rc.payer_icn || DASH}</Typography>
          <Typography sx={{ ...secondaryTextSx, fontSize: 12 }}>DOS {formatDate(rc.service_date)}</Typography>
        </Box>
      ),
    },
    { id: 'charge', label: 'Charge ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (rc) => money(rc.total_charge) },
    { id: 'allowed', label: 'Allowed ($)', width: 120, align: 'right', cellSx: numericCellSx, render: (rc) => money(String(claimTotals(rc).allowed)) },
    { id: 'paid', label: 'Ins Paid ($)', width: 150, align: 'right', cellSx: numericCellSx, render: (rc) => <PaidCell rc={rc} /> },
    {
      id: 'adjusted', label: 'Adjusted ($)', width: 130, align: 'right', cellSx: numericCellSx,
      render: (rc) => {
        const totals = claimTotals(rc);
        return (
          <Box>
            {money(String(totals.adjusted))}
            {totals.denied > 0 && <Typography sx={{ fontSize: 12, color: palette.negative.main }}>{usd(totals.denied)} denied</Typography>}
          </Box>
        );
      },
    },
    { id: 'pr', label: 'Patient Resp. ($)', width: 140, align: 'right', cellSx: numericCellSx, render: (rc) => money(rc.patient_responsibility) },
    {
      id: 'status', label: 'Status', width: 170,
      render: (rc) => <StatusChip label={stateOf(rc)} tones={STATE_TONE} />,
    },
    {
      // What was in the status menu, as buttons: post or match, mark a flagged claim reviewed, appeal a denial.
      id: 'action', label: '', width: 260, align: 'right',
      render: (rc) => <ClaimVerbs verbs={actionsOf(rc)} />,
    },
  ];
  // Phones: three buttons pinned over a 412px table hid the claim, so they sit on a bar under its row instead (renderExpanded).
  const columns = phone ? allColumns.filter((col) => col.id !== 'action') : allColumns;

  return (
    <Box>
      <Header onBack={back} remit={remit}>
        {/* The 835 a remit was read from, as uploaded. */}
        {remit.has_era_file && (
          <CustomButton variant="outline" size={headSize} icon={<MaterialSymbol name="download" size={16} />} loading={eraLoading} onClick={() => void downloadEra()}>
            Download 835
          </CustomButton>
        )}
        {(!manual || remit.has_document) && (
          <CustomButton variant="outline" size={headSize} icon={<MaterialSymbol name="description" size={16} />} loading={pdfLoading} onClick={() => void viewPdf()}>
            {manual ? 'View EOB' : 'View PDF'}
          </CustomButton>
        )}
        {canDelete && remit.can_delete && (
          <CustomButton variant="outline-danger" size={headSize} icon={<MaterialSymbol name="delete" size={16} />} disabled={busy} onClick={() => setDeleting(true)}>
            Delete Remit
          </CustomButton>
        )}
        <CustomButton
          size={headSize}
          icon={<MaterialSymbol name="done_all" size={16} />}
          disabled={!postable.length || busy}
          onClick={() => setPosting(true)}
        >
          {postable.length ? `${chosen.length ? 'Post Selected' : 'Post Remit'} (${toPost.length})` : 'Post Remit'}
        </CustomButton>
      </Header>
      {posting && <PostRemitDialog uuid={uuid} claims={toPost} only={chosen.length ? chosen.map((rc) => rc.uuid) : undefined} onClose={() => { setPosting(false); setPicked([]); }} success={success} error={error} />}
      {appealing && <AppealDialog claimUuid={appealing} onClose={() => setAppealing(null)} success={success} error={error} />}
      {/* The remit is gone once deleted, so its page goes back to the list. */}
      {deleting && <DeleteRemitConfirm uuid={uuid} number={eraControlNumber(remit)} onDeleted={(message) => { success(message); back(); }} onClose={() => setDeleting(false)} />}

      <Summary remit={remit} summary={summary} />
      <BalanceNote offBy={summary.offBy} />
      <RemitFacts remit={remit} />

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1.5 }}>
        {/* Five tabs run wider than a phone: they scroll sideways behind edge chevrons instead of widening the page. */}
        <EdgeScroller sx={{ flex: '0 1 auto', maxWidth: '100%' }} contentSx={{ display: 'flex' }}>
          <PillTabs value={tab} options={tabs} onChange={setTab} ariaLabel="Claims on this remit" variant="segmented" />
        </EdgeScroller>
        <Box sx={{ ml: 'auto' }}>
          <CustomButton variant="text" size="sm" disabled={!rows.length} onClick={() => setExpanded(allOpen ? [] : rows.map((rc) => rc.uuid))}>
            {allOpen ? 'Collapse all' : 'Expand all'}
          </CustomButton>
        </Box>
      </Box>
      <DataTable<RemitClaim>
        ariaLabel="Claims on this remit"
        columns={columns}
        rows={rows}
        getRowKey={(rc) => rc.uuid}
        minWidth={1440}
        // Phones: the claim's buttons sit on a bar under its row, right-aligned to the screen, so the row reads as one block.
        rowSx={(rc) => (phone && (actionsOf(rc).length || expanded.includes(rc.uuid)) ? { '& > td': { borderBottom: 'none' } } : undefined)}
        renderExpanded={(rc) => {
          const detail = expanded.includes(rc.uuid) ? (
            <RemitClaimDetail
              claim={rc}
              busy={busy}
              onMatch={(claim) => void run(() => update.mutateAsync({ uuid, claimUuid: rc.uuid, data: { claim } }), 'Claim matched.')}
            />
          ) : null;
          const verbs = phone ? actionsOf(rc) : [];
          if (!phone || (!verbs.length && !detail)) return detail;
          return (
            <>
              {verbs.length > 0 && <Box sx={phoneVerbsSx}><ClaimVerbs verbs={verbs} /></Box>}
              {detail && <Box sx={{ mx: -2, px: 2, mt: verbs.length ? 1.5 : 0, backgroundColor: palette.secondary['10'] }}>{detail}</Box>}
            </>
          );
        }}
        expandedCellSx={phone ? { pt: 0 } : { backgroundColor: palette.secondary['10'] }}
      />
      {!rows.length && (
        <Typography sx={{ ...secondaryTextSx, fontSize: 13, textAlign: 'center', py: 3 }}>No claims on this remit are in this view.</Typography>
      )}
    </Box>
  );
}

function Header({ onBack, remit, children }: { onBack: () => void; remit?: RemitDetail; children?: ReactNode }) {
  const paid = remit?.paid_date ? ` · Paid ${formatDate(remit.paid_date)}` : '';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
      <IconButton aria-label="Back to remits" onClick={onBack} sx={{ color: palette.text.primary, p: 0.75 }}>
        <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
      </IconButton>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography component="h1" sx={{ fontSize: { xs: 16, sm: 20 }, fontWeight: 600, color: palette.text.primary }}>Remit Details</Typography>
          {remit && (
            <>
              <StatusChip label={REMIT_OUTCOME_LABEL[remit.outcome]} tones={REMIT_OUTCOME_TONE} />
              <StatusChip label={REMIT_SOURCE_LABEL[remit.source]} tones={REMIT_SOURCE_TONE} />
            </>
          )}
        </Box>
        {remit && (
          <Typography sx={{ ...secondaryTextSx, fontSize: 13, mt: 0.25 }}>
            {remit.payer_name || 'Unknown payer'} · {remit.check_number || remit.claimmd_era_id || DASH}{paid}
          </Typography>
        )}
      </Box>
      {/* Phone: the buttons get their own row, right-aligned. */}
      {children && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1, ml: 'auto', width: { xs: '100%', sm: 'auto' } }}>
          {children}
        </Box>
      )}
    </Box>
  );
}

type ClaimVerb = { label: string; disabled?: boolean; primary?: boolean; onClick: () => void };

/** The phone bar under a claim row: the visible width of the scrolling table (`100cqw`), held still while it scrolls. */
const phoneVerbsSx = { position: 'sticky', left: 0, mx: -2, px: 2, width: '100cqw', boxSizing: 'border-box' } as const;

/** A remit claim's verbs as a row of small buttons, right-aligned. */
function ClaimVerbs({ verbs }: { verbs: ClaimVerb[] }) {
  if (!verbs.length) return null;
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 0.75 }}>
      {verbs.map((verb) => (
        <CustomButton key={verb.label} variant={verb.primary ? 'primary' : 'outline'} size="sm" disabled={verb.disabled} onClick={verb.onClick} sx={{ whiteSpace: 'nowrap' }}>
          {verb.label}
        </CustomButton>
      ))}
    </Box>
  );
}

/** The check at a glance: what it paid, what was written off, what the patients owe, and how far posting has got. */
function Summary({ remit, summary }: { remit: RemitDetail; summary: ReturnType<typeof remitSummary> }) {
  const method = PAYMENT_METHOD_LABEL[remit.payment_method] ?? remit.payment_method;
  const tiles: StatTile[] = [
    { label: 'Check Amount', value: money(remit.paid_amount, { symbol: true }), icon: 'payments', tone: 'brand', meta: method || undefined },
    { label: 'Insurance Paid', value: usd(summary.paid), icon: 'attach_money', tone: 'info', meta: `of ${usd(summary.charge)} charged` },
    {
      label: 'Adjusted', value: usd(summary.adjusted), icon: 'sell', tone: summary.denied > 0 ? 'critical' : 'neutral',
      meta: summary.denied > 0 ? `${usd(summary.denied)} denied — stays open` : 'Contractual write-off',
    },
    { label: 'Patient Responsibility', value: usd(summary.patient), icon: 'person', tone: 'neutral', meta: 'Deductible, coinsurance, copay' },
    {
      label: 'Posted', value: `${summary.posted} / ${summary.count}`, icon: summary.review ? 'warning' : 'check_circle',
      tone: summary.review ? 'warning' : summary.posted === summary.count ? 'brand' : 'neutral',
      meta: summary.review ? `${summary.review} need${summary.review === 1 ? 's' : ''} review` : summary.posted === summary.count ? 'All claims posted' : 'Claims posted',
    },
  ];
  return (
    <Box sx={{ mb: 1.5 }}>
      <StatTiles tiles={tiles} columns={5} dense />
    </Box>
  );
}

/** Whether the check equals what its claims paid; when not, the difference is a provider-level adjustment to post by hand. */
function BalanceNote({ offBy }: { offBy: number }) {
  const balanced = offBy === 0;
  const tone = balanced ? palette.positive : palette.warning;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, mb: 1.5, borderRadius: '8px', backgroundColor: tone['05'], color: tone['70'] }}>
      <MaterialSymbol name={balanced ? 'check_circle' : 'warning'} size={18} />
      <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>
        {balanced
          ? 'Balanced: the check equals what its claims paid.'
          : `Out of balance by ${usd(Math.abs(offBy))}: the check is ${offBy > 0 ? 'more' : 'less'} than its claims paid — a provider-level adjustment (PLB) to post by hand.`}
      </Typography>
    </Box>
  );
}

/** The payment, who sent it to whom, and the bank trail — three cards, account numbers masked. */
function RemitFacts({ remit }: { remit: RemitDetail }) {
  const posted = remit.claims.map((rc) => rc.posted_at).filter(Boolean).sort().at(-1) ?? null;
  const groups: { title: string; icon: MaterialSymbolName; facts: [string, string][] }[] = [
    {
      title: 'Payment', icon: 'payments', facts: [
        ['Check / EFT Number', remit.check_number || DASH],
        ['Payment Method', PAYMENT_METHOD_LABEL[remit.payment_method] ?? (remit.payment_method || DASH)],
        ['Payment Date', formatDate(remit.paid_date)],
        ['ERA Date', formatDate(remit.received_at)],
        ['Post Date', formatDate(posted)],
      ],
    },
    {
      title: 'Payer & Provider', icon: 'description', facts: [
        ['Payer', remit.payer_name || DASH],
        ['Payer ID', remit.payerid || DASH],
        ['Billing Provider', remit.practice_name || DASH],
        ['ERA Control Number', eraControlNumber(remit) || DASH],
      ],
    },
    {
      title: 'Bank Trail', icon: 'lock', facts: [
        ['Payer Routing', remit.bank.payer_routing || DASH],
        ['Payer Account', maskAccount(remit.bank.payer_account) || DASH],
        ['Receiver Routing', remit.bank.prov_routing || DASH],
        ['Receiver Account', maskAccount(remit.bank.prov_account) || DASH],
      ],
    },
  ];
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5, mb: 1.5 }}>
      {groups.map((group) => (
        <Box key={group.title} sx={{ ...cardSx, mb: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.25, color: palette.primary.main }}>
            <MaterialSymbol name={group.icon} size={18} />
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>{group.title}</Typography>
          </Box>
          {group.facts.map(([label, value]) => (
            <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.5, borderTop: `1px dashed ${palette.neutral['10']}` }}>
              <Typography sx={{ ...secondaryTextSx, fontSize: 12.5 }}>{label}</Typography>
              <Typography sx={{ fontSize: 13.5, fontWeight: 500, textAlign: 'right', overflowWrap: 'anywhere' }}>{value}</Typography>
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
}

/** Ins Paid with a bar of how much of the charge the payer paid. */
function PaidCell({ rc }: { rc: RemitClaim }) {
  const share = Number(rc.total_charge) ? Math.min(Number(rc.total_paid) / Number(rc.total_charge), 1) : 0;
  return (
    <Box title={`${Math.round(share * 100)}% of the charge paid`}>
      {money(rc.total_paid)}
      <Box sx={{ height: 4, mt: 0.5, ml: 'auto', width: 90, borderRadius: 2, backgroundColor: palette.neutral['10'], overflow: 'hidden' }}>
        <Box sx={{ height: '100%', width: `${share * 100}%`, backgroundColor: rc.status_code === DENIED_STATUS ? palette.negative.main : palette.primary.main }} />
      </Box>
    </Box>
  );
}

/** "CO-45" with the reason in plain words on hover, red when it is a denial. */
function AdjustmentChip({ adjustment, denied }: { adjustment: RemitAdjustment; denied: boolean }) {
  const denial = isDenial(adjustment, denied);
  const reason = CARC[adjustment.code]?.label;
  return (
    <Tooltip title={`${GROUP_LABEL[adjustment.group] ?? adjustment.group}${reason ? ` — ${reason}` : ''}${denial ? ' (denial, stays open)' : ''}`}>
      <Box
        component="span"
        sx={{
          display: 'inline-flex', gap: 0.5, px: 0.75, py: 0.25, mr: 0.5, mb: 0.5, borderRadius: '6px', fontSize: 12, whiteSpace: 'nowrap',
          backgroundColor: denial ? palette.negative['05'] : adjustment.group === 'PR' ? palette.informative['05'] : palette.neutral['05'],
          color: denial ? palette.negative.main : palette.text.primary,
        }}
      >
        <strong>{adjustment.group}-{adjustment.code}</strong> {money(adjustment.amount)}
      </Box>
    </Tooltip>
  );
}

const subTableSx = { ...subSectionSx, '& + &': { mt: 1.5 } } as const;

/** Under a claim: matching (when it is not ours yet), why it needs review, its service lines, and every adjustment in plain words. */
function RemitClaimDetail({ claim, busy, onMatch }: { claim: RemitClaim; busy: boolean; onMatch: (claim: string) => void }) {
  const denied = claim.status_code === DENIED_STATUS;
  const adjustments = adjustmentsOf(claim);
  type Line = RemitClaim['lines'][number];
  const lineColumns: DataTableColumn<Line>[] = [
    { id: 'code', label: 'CPT Code', width: 120, render: (line) => [line.proc_code, ...((line.modifiers as string[] | null) ?? [])].join(' · ') || DASH },
    { id: 'units', label: 'Unit', width: 60, render: (line) => Number(line.units) },
    { id: 'dos', label: 'Service Date', width: 120, render: (line) => formatDate(line.service_date) },
    { id: 'charge', label: 'Charge ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(line.charge) },
    { id: 'allowed', label: 'Allowed ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(line.allowed) },
    { id: 'paid', label: 'Paid ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(line.paid) },
    { id: 'adjusted', label: 'Adjusted ($)', width: 110, align: 'right', cellSx: numericCellSx, render: (line) => money(String(lineTotals(line, denied).adjusted)) },
    { id: 'pr', label: 'Patient ($)', width: 100, align: 'right', cellSx: numericCellSx, render: (line) => money(String(lineTotals(line, denied).patient)) },
    {
      id: 'codes', label: 'Adjustments', width: 240,
      render: (line) => (line.adjustments.length
        ? line.adjustments.map((a, i) => <AdjustmentChip key={i} adjustment={a} denied={denied} />)
        : DASH),
    },
    {
      id: 'control', label: 'Line Control No.', width: 150, cellSx: { maxWidth: 0 },
      render: (line) => <Typography sx={{ ...secondaryTextSx, fontSize: 12 }}><ClippedText text={line.charge_id || DASH} /></Typography>,
    },
  ];
  const adjustmentColumns: DataTableColumn<RemitAdjustment>[] = [
    { id: 'group', label: 'Group', width: 200, render: (a) => `${a.group} · ${GROUP_LABEL[a.group] ?? 'Other'}` },
    {
      id: 'code', label: 'Reason', width: 320,
      render: (a) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <strong>{a.code}</strong>
          <Typography component="span" sx={{ fontSize: 13.5 }}>{CARC[a.code]?.label ?? 'See the payer\'s EOB'}</Typography>
          {isDenial(a, denied) && <StatusChip label="Denial" tones={{ Denial: 'critical' }} />}
        </Box>
      ),
    },
    { id: 'amount', label: 'Amount ($)', width: 140, align: 'right', cellSx: numericCellSx, render: (a) => money(a.amount) },
  ];

  return (
    <Box sx={{ py: 1, minWidth: 0 }}>
      {!claim.claim && !claim.posted_at && (
        <Box sx={{ mb: 1.5, maxWidth: 420 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 0.5 }}>
            Not matched to our claims{claim.patient_name ? ` — ${claim.patient_name}` : ''}
          </Typography>
          <ClaimPicker disabled={busy} onPick={onMatch} />
        </Box>
      )}
      {claim.needs_review && claim.review_reason && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', px: 1.5, py: 1, mb: 1.5, borderRadius: '8px', backgroundColor: palette.warning['05'], color: palette.warning['70'] }}>
          <MaterialSymbol name="warning" size={18} />
          <Typography sx={{ fontSize: 13.5 }}>{claim.review_reason}</Typography>
        </Box>
      )}
      <Box sx={subTableSx}>
        <Typography sx={subSectionTitleSx}>Service Lines</Typography>
        <DataTable ariaLabel="Service lines" columns={lineColumns} rows={[...claim.lines]} getRowKey={(line) => String(claim.lines.indexOf(line))} minWidth={1100} />
      </Box>
      <Box sx={subTableSx}>
        <Typography sx={subSectionTitleSx}>ERA Adjustments</Typography>
        <DataTable ariaLabel="ERA adjustments" columns={adjustmentColumns} rows={adjustments} getRowKey={(a) => String(adjustments.indexOf(a))} minWidth={620} />
      </Box>
    </Box>
  );
}

/** Our claims searched as typed — the pick matches the remit claim to it. */
function ClaimPicker({ disabled, onPick }: { disabled: boolean; onPick: (claimUuid: string) => void }) {
  const [search, setSearch] = useState('');
  const { options, loading, denied } = useClaimSearch(search);
  return (
    <Box>
      <CustomAutoComplete
        options={options}
        value=""
        onChange={(key) => key && onPick(key)}
        onInputChange={setSearch}
        loading={loading}
        disabled={disabled}
        placeholder="Select"
        ariaLabel="Match to a claim"
        noOptionsText="No claims match"
      />
      {denied && <LookupDeniedHint thing="the claims list" />}
    </Box>
  );
}
