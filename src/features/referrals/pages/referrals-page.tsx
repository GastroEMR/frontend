import { useCallback, useEffect, useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import SyncIcon from '@mui/icons-material/Sync';
import { CustomButton, MaterialSymbol, PillTabs } from '../../../components/common';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { describeApiError } from '../../../lib/api-error';
import type { IncomingEmail, IncomingFax } from '../../../sdk/schemas';
import ReferralCreateDrawer from '../components/referral-create-drawer';
import ReferralEmailPane from '../components/referral-email-pane';
import ReferralEmailQueue from '../components/referral-email-queue';
import ReferralFaxPane from '../components/referral-fax-pane';
import ReferralFaxQueue from '../components/referral-fax-queue';
import ReferralList from '../components/referral-list';
import ReferralProcess, { type ProcessSource } from '../components/referral-process';
import { emailProcessSource, faxProcessSource } from '../components/referral-process-sources';
import { buttonMd, buttonSm } from '../components/referral-control-styles';
import { docBodySx, docHeadSx, docSx, mainSx } from '../components/referral-document-pane-styles';
import { DIRECTION_LABEL } from '../components/referral-format';
import { ReferralSentEmailPane, ReferralSentEmailQueue } from '../components/referral-sent-email';
import ReferralSentPane from '../components/referral-sent-pane';
import ReferralSentQueue from '../components/referral-sent-queue';
import { useEmailActions, useReferralEmails, type EmailView } from '../hooks/use-referral-emails';
import { syncMessage, useFaxActions, useReferralFaxes, type FaxView } from '../hooks/use-referral-faxes';
import dayjs from '../../../lib/dayjs';
import { useFaxAgent } from '../hooks/use-fax-agent';
import { deskShows, useFaxDesk } from '../hooks/use-fax-desk';
import { HAS_REFERRAL_LIST } from '../hooks/use-referral-list';
import { NO_RANGE, type DateRange } from '../hooks/use-paged-list';
import { useReferralToasts } from '../hooks/use-referral-toasts';
import { useSentEmails, type SentEmailView } from '../hooks/use-sent-emails';
import { statusSyncMessage, useSentFaxActions, useSentFaxes, type SentView } from '../hooks/use-sent-faxes';
import type { ReferralChannel, ReferralDirection } from '../types';
import { backBarSx, colsSx, pageActionsSx, pageHeadSx, pageSx, shellSx } from './referrals-page-styles';

const DIRECTION_TABS = [
  { value: 'in', label: 'Document In' },
  { value: 'out', label: 'Document Out' },
] as const;
/** The Referral List comes first. It is a design on sample data, so the real API shows the two document tabs only. */
const PAGE_TABS = [{ value: 'list', label: 'Referral List' }, ...DIRECTION_TABS] as const;

const VIEW_KEY = 'referrals-view';

interface SavedView {
  /** Whether the Referral List tab was open. */
  listing?: boolean;
  direction: ReferralDirection;
  channels: Record<ReferralDirection, ReferralChannel>;
  selected: Record<ReferralDirection, string>;
}

function savedView(): SavedView | null {
  try {
    const raw = sessionStorage.getItem(VIEW_KEY);
    return raw ? (JSON.parse(raw) as SavedView) : null;
  } catch {
    return null;
  }
}

/**
 * Fax & Referrals — the intake desk. The Referral List first (referrals only: new patients sent by another
 * physician), then the queue on the left, the record in the middle. Four live queues: Document In by fax (SRFax)
 * and by email (Resend), Document Out by fax and by email.
 */
export default function ReferralsPage() {
  const saved = savedView();
  // A link can name the tab (`?tab=in`); a link from a lead to its fax (`?find=`) always means Document In.
  const [params] = useState(() => new URLSearchParams(window.location.search));
  const linked = params.get('tab') ?? (params.has('find') ? 'in' : '');
  const [listing, setListing] = useState(HAS_REFERRAL_LIST && (linked ? linked === 'list' : saved?.listing !== false));
  const [direction, setDirection] = useState<ReferralDirection>(linked === 'in' || linked === 'out' ? linked : (saved?.direction ?? 'in'));
  // Channel and selection are remembered per direction, so switching
  // Document In ↔ Out and back restores what was open.
  const [channels, setChannels] = useState<Record<ReferralDirection, ReferralChannel>>(saved?.channels ?? { in: 'fax', out: 'fax' });
  const [selected, setSelected] = useState<Record<ReferralDirection, string>>(saved?.selected ?? { in: '', out: '' });
  // A link from a lead opens the list narrowed to that patient's fax (`?find=`).
  const [query, setQuery] = useState(() => params.get('find') ?? '');
  // The From / To filter, shared by every queue like the search box.
  const [range, setRange] = useState<DateRange>(NO_RANGE);
  const [creating, setCreating] = useState(false);
  const { showSuccess, showError, toastRegion } = useReferralToasts();

  // Leaving for the patient chart and coming back must land on the same view.
  useEffect(() => {
    try {
      sessionStorage.setItem(VIEW_KEY, JSON.stringify({ listing, direction, channels, selected }));
    } catch {
      // storage unavailable — the view simply resets on return
    }
  }, [listing, direction, channels, selected]);

  const channel = channels[direction];
  const search = useDebouncedValue(query, 300);
  const liveFax = !listing && direction === 'in' && channel === 'fax';
  const liveSent = !listing && direction === 'out' && channel === 'fax';
  const liveEmail = !listing && direction === 'in' && channel === 'email';
  const liveSentEmail = !listing && direction === 'out' && channel === 'email';

  const [faxView, setFaxView] = useState<FaxView>('all');
  const [faxState, setFaxState] = useState('');
  const faxList = useReferralFaxes(search, faxView, range, faxState, liveFax);
  const faxActions = useFaxActions();
  const faxAgent = useFaxAgent();
  const faxDesk = useFaxDesk();
  const [bucket, setBucket] = useState('');
  const deskDay = dayjs().format('YYYY-MM-DD');
  const faxRows = faxList.rows.filter((fax) => faxAgent.inView(fax, faxView)
    && deskShows(faxAgent.find(fax), ['done', 'alone', 'filtered', 'byHand'].includes(faxAgent.status(fax) ?? ''), faxDesk.state, faxView, bucket, deskDay));
  // One card per fax, however many patients it carries. The open record stays
  // on screen after it leaves the current view (read in Unread, say); the
  // list copy wins while it is there.
  const [openFax, setOpenFax] = useState<IncomingFax | null>(null);
  // Process document, over whichever record (fax or email) asked for it.
  const [processing, setProcessing] = useState<ProcessSource | null>(null);
  const closeProcess = useCallback(() => setProcessing(null), []);
  const selectedFax = liveFax
    ? (faxList.rows.find((fax) => fax.uuid === selected.in) ?? (openFax?.uuid === selected.in ? openFax : null))
    : null;

  const [sentView, setSentView] = useState<SentView>('all');
  const sentList = useSentFaxes(search, sentView, range, liveSent);
  const sentActions = useSentFaxActions();
  const selectedSent = liveSent ? (sentList.rows.find((fax) => fax.uuid === selected.out) ?? null) : null;
  // A resend and the fax it resends link to each other; the other may sit outside the current view
  // (a Queued resend under Failed), so that view gives way to All.
  const openSent = (uuid: string) => {
    if (!sentList.rows.some((fax) => fax.uuid === uuid)) setSentView('all');
    setSelected((prev) => ({ ...prev, out: uuid }));
  };

  const [emailView, setEmailView] = useState<EmailView>('all');
  const [emailState, setEmailState] = useState('');
  const emailList = useReferralEmails(search, emailView, emailState, range, liveEmail);
  const emailActions = useEmailActions();
  const [openEmail, setOpenEmail] = useState<IncomingEmail | null>(null);
  const selectedEmail = liveEmail
    ? (emailList.rows.find((email) => email.uuid === selected.in) ?? (openEmail?.uuid === selected.in ? openEmail : null))
    : null;

  const [sentEmailView, setSentEmailView] = useState<SentEmailView>('all');
  const sentEmails = useSentEmails(search, sentEmailView, range, liveSentEmail);
  const selectedSentEmail = liveSentEmail ? (sentEmails.rows.find((email) => email.uuid === selected.out) ?? null) : null;

  // A selection restored from sessionStorage is looked up in a list that may still be loading:
  // show the pane's shape until it arrives, not "Select a … to view it".
  const restoring =
    Boolean(selected[direction]) &&
    !(selectedFax ?? selectedSent ?? selectedEmail ?? selectedSentEmail) &&
    (liveSent ? sentList.isLoading : liveSentEmail ? sentEmails.isLoading : liveEmail ? emailList.isLoading : faxList.isLoading);
  const paneSkeleton = (
    <Box component="main" sx={mainSx} aria-busy="true">
      <Box sx={docSx}>
        <Box component="header" sx={docHeadSx}>
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" width="40%" sx={{ fontSize: 16 }} />
            <Skeleton variant="text" width="60%" sx={{ fontSize: 12 }} />
          </Box>
        </Box>
        <Box sx={docBodySx}>
          <Skeleton variant="rounded" sx={{ flex: 1, m: '10px' }} />
        </Box>
      </Box>
    </Box>
  );

  const syncFaxes = () =>
    faxActions
      .sync()
      .then((result) => showSuccess(syncMessage(result)))
      .catch((error) => showError(describeApiError(error, 'Could not sync faxes from SRFax.')));

  const syncSentStatuses = () =>
    sentActions
      .syncStatuses()
      .then((result) => showSuccess(statusSyncMessage(result)))
      .catch((error) => showError(describeApiError(error, 'Could not sync with the SRFax outbox.')));

  const changeChannel = (next: ReferralChannel) => {
    setChannels((prev) => ({ ...prev, [direction]: next }));
    // Each queue keeps its own search box; the open record belongs to the one just left.
    setQuery('');
    setSelected((prev) => ({ ...prev, [direction]: '' }));
  };

  /** Opening a record reads it for the whole desk. */
  const select = (id: string) => {
    setSelected((prev) => ({ ...prev, [direction]: id }));
    const fax = liveFax ? faxList.rows.find((f) => f.uuid === id) : undefined;
    setOpenFax(fax ?? null);
    if (fax && !fax.is_read) {
      faxActions.markRead(fax.uuid, true).catch((error) => showError(describeApiError(error, 'Could not mark the fax read.')));
    }
    const email = liveEmail ? emailList.rows.find((e) => e.uuid === id) : undefined;
    setOpenEmail(email ?? null);
    if (email && !email.is_read) {
      emailActions.markRead(email.uuid, true).catch((error) => showError(describeApiError(error, 'Could not mark the email read.')));
    }
  };

  return (
    <Box sx={pageSx}>
      <Box sx={pageHeadSx}>
        <Typography
          component="h1"
          sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' }}
        >
          Fax &amp; Referrals
        </Typography>
        <PillTabs
          value={listing ? 'list' : direction}
          options={HAS_REFERRAL_LIST ? PAGE_TABS : DIRECTION_TABS}
          onChange={(next) => {
            setListing(next === 'list');
            if (next !== 'list') setDirection(next);
            setQuery('');
          }}
          ariaLabel="Fax and referrals"
        />
        <Box sx={pageActionsSx}>
          {liveFax ? (
            <CustomButton variant="outline" sx={buttonMd} icon={<SyncIcon sx={{ fontSize: 18 }} />} loading={faxActions.isSyncing} onClick={() => void syncFaxes()}>
              Sync Fax
            </CustomButton>
          ) : null}
          {liveSent ? (
            <CustomButton variant="outline" sx={buttonMd} icon={<SyncIcon sx={{ fontSize: 18 }} />} loading={sentActions.isSyncing} onClick={() => void syncSentStatuses()}>
              Sync Outbox
            </CustomButton>
          ) : null}
          {/* Document In arrives on its own (SRFax sync, Resend webhook); only outgoing referrals are created here. */}
          {!listing && direction === 'out' ? (
            <CustomButton variant="primary" sx={buttonMd} icon={<MaterialSymbol name="add" size={18} />} onClick={() => setCreating(true)}>
              Create {DIRECTION_LABEL.out}
            </CustomButton>
          ) : null}
        </Box>
      </Box>

      <Box sx={shellSx}>
        {listing ? <ReferralList agentState={faxAgent.state} onSuccess={showSuccess} /> : null}
        {!listing && selected[direction] ? (
          <Box sx={backBarSx}>
            <CustomButton
              variant="outline"
              size="sm"
              sx={buttonSm}
              icon={<MaterialSymbol name="arrow_back" size={16} />}
              onClick={() => setSelected((prev) => ({ ...prev, [direction]: '' }))}
            >
              Back to list
            </CustomButton>
          </Box>
        ) : null}
        {listing ? null : <Box sx={colsSx(false, Boolean(selected[direction]))}>
          {liveSent ? (
            <>
              <ReferralSentQueue
                faxes={sentList.rows}
                loading={sentList.isLoading}
                error={sentList.isError}
                hasMore={sentList.hasMore}
                loadingMore={sentList.isLoadingMore}
                onLoadMore={sentList.loadMore}
                selectedUuid={selected.out}
                onSelect={select}
                view={sentView}
                onViewChange={setSentView}
                query={query}
                onQueryChange={setQuery}
                range={range}
                onRangeChange={setRange}
                onChannelChange={changeChannel}
              />
              {restoring ? paneSkeleton : <ReferralSentPane fax={selectedSent} onError={showError} onSuccess={showSuccess} onOpen={openSent} />}
            </>
          ) : liveSentEmail ? (
            <>
              <ReferralSentEmailQueue
                emails={sentEmails.rows}
                loading={sentEmails.isLoading}
                error={sentEmails.isError}
                hasMore={sentEmails.hasMore}
                loadingMore={sentEmails.isLoadingMore}
                onLoadMore={sentEmails.loadMore}
                selectedUuid={selected.out}
                onSelect={select}
                view={sentEmailView}
                onViewChange={setSentEmailView}
                query={query}
                onQueryChange={setQuery}
                range={range}
                onRangeChange={setRange}
                onChannelChange={changeChannel}
              />
              {restoring ? paneSkeleton : <ReferralSentEmailPane email={selectedSentEmail} onError={showError} />}
            </>
          ) : liveEmail ? (
            <>
              <ReferralEmailQueue
                emails={emailList.rows}
                loading={emailList.isLoading}
                error={emailList.isError}
                hasMore={emailList.hasMore}
                loadingMore={emailList.isLoadingMore}
                onLoadMore={emailList.loadMore}
                selectedUuid={selected.in}
                onSelect={select}
                view={emailView}
                onViewChange={setEmailView}
                query={query}
                onQueryChange={setQuery}
                state={emailState}
                onStateChange={setEmailState}
                range={range}
                onRangeChange={setRange}
                onChannelChange={changeChannel}
              />
              {restoring ? paneSkeleton : (
                <ReferralEmailPane
                  email={selectedEmail}
                  onProcess={(email) => setProcessing(emailProcessSource(email, emailActions, showError))}
                  onSuccess={showSuccess}
                  onError={showError}
                />
              )}
            </>
          ) : (
            <>
              <ReferralFaxQueue
                faxes={faxRows}
                agent={faxAgent}
                desk={faxDesk}
                bucket={bucket}
                onBucketChange={setBucket}
                loading={faxList.isLoading}
                error={faxList.isError}
                hasMore={faxList.hasMore}
                loadingMore={faxList.isLoadingMore}
                onLoadMore={faxList.loadMore}
                selectedUuid={selected.in}
                onSelect={select}
                view={faxView}
                onViewChange={setFaxView}
                query={query}
                onQueryChange={setQuery}
                state={faxState}
                onStateChange={setFaxState}
                range={range}
                onRangeChange={setRange}
                onChannelChange={changeChannel}
              />
              {restoring ? paneSkeleton : (
                <ReferralFaxPane
                  fax={selectedFax}
                  agent={faxAgent}
                  desk={faxDesk}
                  onProcess={(fax) => setProcessing(faxProcessSource(fax, faxActions, showError))}
                  onSuccess={showSuccess}
                  onError={showError}
                />
              )}
            </>
          )}
        </Box>}
      </Box>

      {processing ? (
        <ReferralProcess
          key={processing.uuid}
          source={processing}
          onClose={closeProcess}
          onFinish={(message) => {
            setProcessing(null);
            showSuccess(message);
          }}
          onSuccess={showSuccess}
          onError={showError}
        />
      ) : null}

      {creating ? (
        <ReferralCreateDrawer
          onClose={() => setCreating(false)}
          onSent={(message, sentChannel, sentUuid) => {
            setCreating(false);
            showSuccess(message);
            // Land on what was just sent, in the list it now heads.
            setDirection('out');
            setChannels((prev) => ({ ...prev, out: sentChannel }));
            // The send forms refresh their list themselves; show it from the top.
            if (sentChannel === 'fax') setSentView('all');
            else setSentEmailView('all');
            if (sentUuid) setSelected((prev) => ({ ...prev, out: sentUuid }));
          }}
        />
      ) : null}
      {toastRegion}
    </Box>
  );
}
