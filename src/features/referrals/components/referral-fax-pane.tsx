import { useState } from 'react';
import { Box, IconButton, Menu, MenuItem, Skeleton, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { CustomButton, MaterialSymbol, documentBlobQuery } from '../../../components/common';
import { useBlobUrl } from '../../../hooks/use-object-url';
import { describeApiError } from '../../../lib/api-error';
import { formatPhone } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import type { IncomingFax } from '../../../sdk/schemas';
import {
  faxBadge,
  faxContentUrl,
  faxExtract,
  faxName,
  faxPatientNames,
  isDecided,
  isStored,
  useFaxActions,
} from '../hooks/use-referral-faxes';
import { AGENT_BADGE, type FaxAgent } from '../hooks/use-fax-agent';
import { HAS_FAX_DESK, type FaxDesk } from '../hooks/use-fax-desk';
import { FaxDeskStrip } from './referral-fax-desk';
import { AgentPill, StatPill, TonePill } from './referral-badges';
import { buttonSm } from './referral-control-styles';
import {
  addonCaretSx,
  addonItemSx,
  addonMenuPaperSx,
  addonSx,
  docActionsSx,
  docBodySx,
  docHeadSx,
  docKindSx,
  docMetaSx,
  docNameSx,
  docSx,
  emptySx,
  emptyTextSx,
  emptyTitleSx,
  mainSx,
  pagerSx,
  viewerCountSx,
  viewerHeadSx,
  viewerSx,
  viewerTitleSx,
  vcountSx,
  vtoolSx,
  zoomSx,
} from './referral-document-pane-styles';
import {
  bannerSx,
  faxGlyphSx,
  framePlaceholderSx,
  sentListSx,
  frameSx,
} from './referral-fax-styles';
import ReferralFaxAgent from './referral-fax-agent';
import { longWhen } from './referral-format';
import ReferralForwardDialog from './referral-forward-dialog';
import ReferralRejectDialog from './referral-reject-dialog';

/**
 * The fax in the reference's viewer: "Document N of M" with download/print
 * above, paging arrows and zoom over the page. The
 * PDF is the browser's own viewer, its toolbar hidden so these controls are
 * the only ones. It is loaded whole as a blob: Chrome ignores `#page` on a PDF
 * it streams from the signed URL, so paging would always land on page 1.
 */
// ponytail: pages are views into one PDF (`#page=N`), not separate files — per-page download/pick needs a backend split (pypdf).
export function FaxDocument({
  fax,
  first = 1,
  last = fax.page_count ?? 1,
  busy,
  onDownload,
  onPrint,
}: {
  fax: IncomingFax;
  /** This referral's pages in the fax (1-based, inclusive): a fax can carry several patients. */
  first?: number;
  last?: number;
  busy: boolean;
  onDownload: () => void;
  onPrint: () => void;
}) {
  if (!isStored(fax)) {
    const problem = fax.status === 'FAILED' || fax.status === 'REJECTED';
    return (
      <Box sx={frameSx}>
        <Box sx={framePlaceholderSx}>
          <MaterialSymbol name={problem ? 'error' : 'schedule'} size={32} color={problem ? palette.negative['70'] : palette.secondary['50']} />
          <Typography sx={{ fontWeight: 600, color: palette.secondary['100'] }}>
            {problem ? 'This fax could not be stored' : 'Fetching the document from SRFax'}
          </Typography>
          <Typography sx={{ fontSize: 12 }}>
            {problem ? fax.failure_reason || 'No reason was recorded.' : 'It appears here after the next sync. Use Sync Fax to fetch it now.'}
          </Typography>
        </Box>
      </Box>
    );
  }
  return (
    <PdfViewer
      contentUrl={faxContentUrl(fax.uuid)}
      title={faxName(fax)}
      first={first}
      last={last}
      busy={busy}
      onDownload={onDownload}
      onPrint={onPrint}
    />
  );
}

/**
 * A stored PDF in the reference's viewer: "Document N of M" with download and
 * print above, paging arrows and zoom over the page. Received and sent faxes
 * both open in it.
 */
export function PdfViewer({
  contentUrl,
  title,
  first = 1,
  last,
  busy,
  onDownload,
  onPrint,
}: {
  contentUrl: string;
  title: string;
  /** The pages to show (1-based, inclusive); `last` defaults to `first`. */
  first?: number;
  last?: number;
  busy: boolean;
  onDownload: () => void;
  onPrint: () => void;
}) {
  const { data: blob, error } = useQuery(documentBlobQuery(contentUrl));
  const pdfUrl = useBlobUrl(blob);
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(1);
  const pages = Math.max(1, (last ?? first) - first + 1);

  const open = (next: number) => {
    setPage(next);
    setZoom(1);
  };
  // 100% is "fit the width", as the reference's sheet does; other steps are absolute.
  const fit = zoom === 1 ? 'view=FitH' : `zoom=${Math.round(zoom * 100)}`;

  return (
    <Box sx={viewerSx}>
      <Box sx={viewerHeadSx}>
        <Box component="span" sx={viewerCountSx}>
          Document {page + 1} of {pages}
        </Box>
        <Box component="span" sx={viewerTitleSx}>
          {pages > 1 || first > 1 ? `Page ${first + page}` : title}
        </Box>
        <Box sx={{ flex: 1 }} />
        <IconButton aria-label="Download" sx={vtoolSx} disabled={busy} onClick={onDownload}>
          <MaterialSymbol name="download" size={18} />
        </IconButton>
        <IconButton aria-label="Print" sx={vtoolSx} disabled={busy} onClick={onPrint}>
          <MaterialSymbol name="print" size={18} />
        </IconButton>
      </Box>

      <Box sx={frameSx}>
        {error ? (
          <Box sx={framePlaceholderSx}>{describeApiError(error, 'Could not open this document.')}</Box>
        ) : pdfUrl ? (
          // Keyed: a hash-only src change does not re-navigate every PDF viewer.
          <iframe
            key={`${page}-${zoom}`}
            src={`${pdfUrl}#page=${first + page}&${fit}&toolbar=0&navpanes=0`}
            title={`${title}, page ${first + page}`}
          />
        ) : (
          <Skeleton variant="rectangular" width="100%" height="100%" aria-label="Loading the fax" />
        )}
        <IconButton aria-label="Previous document" sx={pagerSx('left')} disabled={page === 0} onClick={() => open(page - 1)}>
          <MaterialSymbol name="chevron_left" size={20} />
        </IconButton>
        <IconButton aria-label="Next document" sx={pagerSx('right')} disabled={page >= pages - 1} onClick={() => open(page + 1)}>
          <MaterialSymbol name="chevron_right" size={20} />
        </IconButton>
        <Box sx={zoomSx}>
          <IconButton
            aria-label="Zoom out"
            sx={vtoolSx}
            onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
          >
            <MaterialSymbol name="remove" size={18} />
          </IconButton>
          <Box component="span" sx={vcountSx}>
            {Math.round(zoom * 100)}%
          </Box>
          <IconButton
            aria-label="Zoom in"
            sx={vtoolSx}
            onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.25) * 100) / 100))}
          >
            <MaterialSymbol name="add" size={18} />
          </IconButton>
        </Box>
      </Box>

    </Box>
  );
}

/** What the desk should know first, as one line under the header — or nothing. */
function FaxBanner({ fax }: { fax: IncomingFax }) {
  const rejected = fax.patients.find((entry) => entry.rejected_at);
  if (rejected && fax.patients.every(isDecided)) {
    return (
      <Box role="alert" sx={bannerSx('critical')}>
        <MaterialSymbol name="error" size={16} />
        <span>
          <strong>Rejected{rejected.rejected_by_name ? ` by ${rejected.rejected_by_name}` : ''}:</strong> {rejected.rejection_reason}
          {fax.removed_from_srfax_at ? ' · Removed from the SRFax account.' : ' · Still on the SRFax account (it could not be reached).'}
        </span>
      </Box>
    );
  }
  if (fax.status === 'FAILED') {
    return (
      <Box role="alert" sx={bannerSx('critical')}>
        <MaterialSymbol name="error" size={16} />
        <span>
          <strong>Failed after {fax.retry_count} attempts.</strong> Retry it through the API once SRFax or storage is back.
        </span>
      </Box>
    );
  }
  if (fax.status === 'REJECTED') {
    return (
      <Box role="alert" sx={bannerSx('warning')}>
        <MaterialSymbol name="warning" size={16} />
        <span>
          <strong>Rejected:</strong> {fax.failure_reason || 'the document did not pass validation.'}
        </span>
      </Box>
    );
  }
  return null;
}

/**
 * Centre pane for Document In → Fax: one fax, however many patients it
 * carries — the number it came from, when, the patients found in it, and the
 * PDF. Process converts each patient; Reject turns down those not converted.
 * The fax stays in the queue whatever is done with it.
 */
export default function ReferralFaxPane({
  fax,
  agent,
  desk,
  onProcess,
  onSuccess,
  onError,
}: {
  fax: IncomingFax | null;
  agent: FaxAgent;
  desk: FaxDesk;
  /** Process document: the page opens the OCR review screen, one tab per patient. */
  onProcess: (fax: IncomingFax) => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [addonAnchor, setAddonAnchor] = useState<HTMLElement | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [forwarding, setForwarding] = useState(false);
  const actions = useFaxActions();

  if (!fax) {
    return (
      <Box component="main" sx={mainSx}>
        <Box sx={emptySx}>
          <MaterialSymbol name="print" size={32} color={palette.secondary['50']} />
          <Typography component="h2" sx={emptyTitleSx}>
            Select a fax to view it
          </Typography>
          <Typography sx={emptyTextSx}>Pick a fax from the queue to read it and assign it to a patient.</Typography>
        </Box>
      </Box>
    );
  }

  const stored = isStored(fax);
  const badge = faxBadge(fax);
  const agentFax = agent.find(fax);
  const agentState = agent.status(fax);
  const names = agentState === 'working' ? [] : faxPatientNames(fax);
  // Filed by the agent: processing or rejecting it again would file it twice.
  const agentFiled = agentState === 'done' || agentState === 'alone' || agentState === 'part';
  const undecided = fax.patients.some((entry) => !isDecided(entry));
  // Rejected — every patient in it turned down: nothing is left to act on.
  const rejected = fax.patients.length > 0 && fax.patients.every((entry) => entry.rejected_at);
  const run = (action: (uuid: string) => Promise<void>) => {
    setAddonAnchor(null);
    setBusy(true);
    action(fax.uuid)
      .catch((e) => onError(describeApiError(e, 'Could not open the fax.')))
      .finally(() => setBusy(false));
  };
  const close = (then: () => void) => () => {
    setAddonAnchor(null);
    then();
  };
  // Every fax is a referral from a referring provider: Process reads it (OCR)
  // and converts each patient in it — into an existing chart or a new one.
  const menu = [
    { id: 'forward', label: 'Forward referral', disabled: !stored, act: close(() => setForwarding(true)) },
    { id: 'download', label: 'Download original', disabled: !stored || busy, act: () => run(actions.download) },
    {
      id: 'unread',
      label: 'Mark as unread',
      disabled: !fax.is_read,
      act: close(() =>
        void actions.markRead(fax.uuid, false).catch((e) => onError(describeApiError(e, 'Could not mark the fax unread.'))),
      ),
    },
    { id: 'reject', label: agentFax && agentFax.type !== 'New patient referral' ? 'Reject fax' : 'Reject referral', disabled: !stored || !undecided || agentFiled, act: close(() => setRejecting(true)), destructive: true },
  ];

  return (
    <Box component="main" sx={mainSx}>
      <Box sx={docSx}>
        <Box component="header" sx={docHeadSx}>
          <Box component="span" aria-hidden sx={{ ...faxGlyphSx(stored ? 'new' : 'muted'), width: 34, height: 34 }}>
            <MaterialSymbol name="print" size={18} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box component="h2" sx={{ ...docNameSx, m: 0 }}>
              {fax.sender_fax_number ? formatPhone(fax.sender_fax_number) : 'Unknown sender'}
              <Box component="span" sx={docKindSx}>Document In</Box>
              {agentFax?.alert || fax.patients.some((entry) => faxExtract(entry).urgent) ? <StatPill /> : null}
              {agentState ? <AgentPill {...AGENT_BADGE[agentState]} /> : <TonePill tone={badge.tone} label={badge.label} />}
            </Box>
            <Box component="dl" sx={{ ...docMetaSx, m: 0 }}>
              {agentFax?.from ? (
                <div>
                  <dt>From</dt>
                  <dd>{agentFax.from}</dd>
                </div>
              ) : null}
              <div>
                <dt>Received</dt>
                <dd>{longWhen(fax.received_at)}</dd>
              </div>
              {names.length ? (
                <div>
                  <dt>{names.length === 1 ? 'Patient' : `${names.length} patients`}</dt>
                  <dd>{names.join(', ')}</dd>
                </div>
              ) : null}
            </Box>
          </Box>
          <Box sx={{ flex: 1 }} />
          <Box sx={docActionsSx}>
          {/* The desk's main action on a referral: its own button, not a menu item. */}
          <CustomButton
            variant="outline"
            size="sm"
            icon={<MaterialSymbol name="description" size={16} />}
            sx={buttonSm}
            disabled={!stored || rejected || agentFiled || agentState === 'working'}
            onClick={() => onProcess(fax)}
          >
            Process document
          </CustomButton>
          <Box sx={addonSx}>
            <CustomButton
              variant="primary"
              size="sm"
              icon={<MaterialSymbol name="add" size={16} />}
              sx={{ ...buttonSm, borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
              disabled={rejected}
              onClick={(e) => setAddonAnchor(e.currentTarget)}
            >
              Add on
            </CustomButton>
            <Box
              component="button"
              type="button"
              aria-label="More fax actions"
              aria-haspopup="true"
              aria-expanded={Boolean(addonAnchor)}
              sx={addonCaretSx}
              disabled={rejected}
              onClick={(e) => setAddonAnchor(e.currentTarget)}
            >
              <MaterialSymbol name="keyboard_arrow_down" size={18} />
            </Box>
            <Menu
              anchorEl={addonAnchor}
              open={Boolean(addonAnchor)}
              onClose={() => setAddonAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: addonMenuPaperSx } }}
              transitionDuration={0}
            >
              {menu.map((item) => (
                <MenuItem key={item.id} sx={addonItemSx(Boolean(item.destructive))} disabled={item.disabled} onClick={item.act}>
                  {item.label}
                </MenuItem>
              ))}
            </Menu>
          </Box>
          </Box>
        </Box>

        {HAS_FAX_DESK && agentFax && agentState !== 'working' && agentState !== 'filtered' ? <FaxDeskStrip key={fax.uuid} fax={agentFax} desk={desk} onSuccess={onSuccess} /> : null}
        <FaxBanner fax={fax} />
        {fax.outgoing.length ? (
          <Box sx={sentListSx} aria-label="Faxes sent from this one">
            {fax.outgoing.map((row) => (
              <Box key={row.uuid} className={row.status === 'FAILED' ? 'failed' : undefined}>
                <MaterialSymbol name={row.status === 'FAILED' ? 'error' : 'send'} size={14} />{' '}
                {row.kind === 'FORWARD' ? 'Forwarded' : 'Rejection notice sent'} to{' '}
                {row.recipient_name ? `${row.recipient_name}, ` : ''}
                {formatPhone(row.to_number.slice(-10))} · {longWhen(row.created_at)}
                {row.sent_by_name ? ` · ${row.sent_by_name}` : ''} ·{' '}
                {row.status === 'FAILED' ? `Failed — ${row.error}` : 'Queued with SRFax'}
              </Box>
            ))}
          </Box>
        ) : null}

        <Box sx={docBodySx}>
          {agentFax && agentState && agentState !== 'byHand' ? (
            <ReferralFaxAgent key={fax.uuid} fax={agentFax} status={agentState} agent={agent} onSuccess={onSuccess} />
          ) : (
            <FaxDocument
              key={fax.uuid}
              fax={fax}
              busy={busy}
              onDownload={() => run(actions.download)}
              onPrint={() => run(actions.openForPrint)}
            />
          )}
        </Box>
      </Box>

      {rejecting ? (
        <ReferralRejectDialog
          senderLabel={fax.sender_fax_number ? `Notify the sender by fax at ${formatPhone(fax.sender_fax_number)}` : undefined}
          onCancel={() => setRejecting(false)}
          onConfirm={(reason, note, notifySender) => {
            setRejecting(false);
            actions
              .reject(fax.uuid, reason, note, notifySender)
              .then((updated) => {
                const notice = notifySender ? updated?.outgoing.find((row) => row.kind === 'REJECT_NOTICE') : undefined;
                if (notice?.status === 'FAILED') onError(`Referral rejected, but the notice was not sent — ${notice.error}`);
                else if (notifySender && !notice) onError('Referral rejected, but the notice was not sent — SRFax could not be reached.');
                else onSuccess(`Referral rejected — ${reason}.${notice ? ' The sender is being notified by fax.' : ''}`);
              })
              .catch((e) => onError(describeApiError(e, 'Could not reject the referral.')));
          }}
        />
      ) : null}
      {forwarding ? (
        <ReferralForwardDialog
          fax={fax}
          onClose={() => setForwarding(false)}
          onSent={(message) => {
            setForwarding(false);
            onSuccess(message);
          }}
        />
      ) : null}
    </Box>
  );
}
