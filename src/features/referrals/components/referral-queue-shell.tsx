import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge, Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomLabel, CustomSearchFilter, CustomSelect, DatePickerField, MaterialSymbol, PillTabs } from '../../../components/common';
import { isReversed, type DateRange } from '../hooks/use-paged-list';
import type { ReferralChannel } from '../types';
import { buttonSm } from './referral-control-styles';
import { loadMoreSx } from './referral-fax-styles';
import {
  channelTabsSx,
  chipSx,
  chipsRowSx,
  dateBlockSx,
  dateFieldsSx,
  filterBadgeSx,
  filterButtonSx,
  listEmptySx,
  listSx,
  queueSx,
  searchInputSx,
  searchRowSx,
} from './referral-queue-styles';

const CHANNEL_TABS = [
  { value: 'fax', label: 'Fax' },
  { value: 'email', label: 'Email' },
] as const;

/**
 * The left rail every live queue shares: channel tabs, search, the quick-view
 * chips (each a server filter) and a list that pages in as it scrolls. The
 * cards are the children; what differs between queues is only the card.
 */
export default function ReferralQueueShell<V extends string>({
  channel,
  ariaLabel,
  views,
  view,
  onViewChange,
  onQueryChange,
  searchPlaceholder = 'Search…',
  statuses,
  status = '',
  onStatusChange,
  range,
  onRangeChange,
  rangeLabel = 'Date',
  onChannelChange,
  loading,
  error,
  errorText,
  empty,
  count,
  hasMore,
  loadingMore,
  onLoadMore,
  below,
  children,
}: {
  channel: ReferralChannel;
  ariaLabel: string;
  views: readonly { id: V; label: string }[];
  view: V;
  onViewChange: (view: V) => void;
  onQueryChange: (query: string) => void;
  /** Says what the search box matches ("Search by Fax No, Patient Name"). */
  searchPlaceholder?: string;
  /** Queues that filter by status pass these: the badge labels their cards show. */
  statuses?: readonly { value: string; label: string }[];
  status?: string;
  onStatusChange?: (status: string) => void;
  /** Queues that filter by date pass both; the From / To row shows only then. */
  range?: DateRange;
  onRangeChange?: (range: DateRange) => void;
  /** Which date the range filters on, shown above it ("Received", "Sent"). */
  rangeLabel?: string;
  onChannelChange: (channel: ReferralChannel) => void;
  loading: boolean;
  error: boolean;
  errorText: string;
  /** What to say when the list is empty (the caller knows which view and search it is). */
  empty: string;
  /** How many cards are drawn — the scroll sentinel re-arms when it changes. */
  count: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  /** Drawn under the quick views: the fax desk's buckets. */
  below?: ReactNode;
  children: ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement | null>(null);
  const hasRange = !!(range && onRangeChange);
  const hasStatus = !!(statuses && onStatusChange);
  // A reversed range isn't sent (`rangeParams`), so it doesn't count as applied (KAN-1849).
  const applied = Number(!!(range && (range.from || range.to) && !isReversed(range))) + Number(!!status);
  // The filters stay out of the way until asked for; one already set
  // (coming back from another tab) opens with them showing.
  const [showFilters, setShowFilters] = useState(applied > 0);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !loadingMore) onLoadMore();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, onLoadMore, count]);

  return (
    <Box component="aside" aria-label={ariaLabel} sx={queueSx}>
      <Box sx={channelTabsSx}>
        <PillTabs value={channel} options={CHANNEL_TABS} onChange={onChannelChange} ariaLabel="Channel" />
      </Box>
      <Box sx={searchRowSx}>
        <Box sx={searchInputSx}>
          <CustomSearchFilter
            textData={{ placeholder: searchPlaceholder, btnTitle: 'Search' }}
            width="100%"
            hasStartSearchIcon
            onSearch={onQueryChange}
          />
        </Box>
        {hasRange || hasStatus ? (
          <Badge badgeContent={applied} color="primary" invisible={!applied} sx={filterBadgeSx}>
            <CustomButton
              variant="outline"
              icon={<MaterialSymbol name="filter_alt" size={16} />}
              sx={filterButtonSx(showFilters)}
              aria-label={`${showFilters ? 'Hide' : 'Show'} filters${applied ? `, ${applied} applied` : ''}`}
              onClick={() => setShowFilters((open) => !open)}
            />
          </Badge>
        ) : null}
      </Box>
      {showFilters && statuses && onStatusChange ? (
        <Box sx={dateBlockSx}>
          <CustomLabel label="Status" />
          <CustomSelect
            name="status"
            placeholder="Select"
            ariaLabel="Status"
            value={status}
            items={[...statuses]}
            fontSize="14px"
            onChange={(event) => onStatusChange(String(event.target.value ?? ''))}
          />
        </Box>
      ) : null}
      {range && onRangeChange && showFilters ? (
        <Box role="group" aria-label={`${rangeLabel} date range`} sx={dateBlockSx}>
          <Box sx={dateFieldsSx}>
            {(['from', 'to'] as const).map((end) => (
              <Box key={end}>
                <CustomLabel label={`${rangeLabel} ${end === 'from' ? 'From' : 'To'}`} />
                <DatePickerField
                  value={range[end]}
                  // From after To is said here and not applied (`rangeParams`). Not min/max bounds:
                  // those answer a typed date with a bare "Invalid date." and keep the old one.
                  hasError={end === 'to' && isReversed(range)}
                  errorMessage={`${rangeLabel} From must be on or before ${rangeLabel} To.`}
                  disableFuture
                  fontSize="14px"
                  onChange={(date) => onRangeChange({ ...range, [end]: date })}
                />
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}
      <Box role="group" aria-label="Quick views" sx={chipsRowSx}>
        {views.map((item) => (
          <Box
            key={item.id}
            component="button"
            type="button"
            aria-pressed={item.id === view}
            sx={chipSx(item.id === view)}
            onClick={() => onViewChange(item.id)}
          >
            {item.label}
          </Box>
        ))}
      </Box>
      {below}
      <Box sx={listSx}>
        {loading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={84} sx={{ m: '8px 10px' }} />) : null}
        {!loading && error ? <Typography sx={listEmptySx}>{errorText}</Typography> : null}
        {!loading && !error && count === 0 ? <Typography sx={listEmptySx}>{empty}</Typography> : null}
        {children}
        {hasMore ? (
          <Box ref={sentinel} sx={loadMoreSx}>
            <CustomButton variant="outline" size="sm" sx={buttonSm} loading={loadingMore} onClick={onLoadMore}>
              Load more
            </CustomButton>
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
