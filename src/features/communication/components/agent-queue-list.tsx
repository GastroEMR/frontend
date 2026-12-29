import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomSearchFilter, MaterialSymbol, type MaterialSymbolName } from '../../../components/common';
import { AgentPill } from '../../referrals/components/referral-badges';
import { faxGlyphSx } from '../../referrals/components/referral-fax-styles';
import {
  cardBodySx, cardFootSx, cardLineSx, cardNameSx, cardSx, cardTopSx, cardWhenSx, chipSx, chipsRowSx, listEmptySx, listSx, searchInputSx, searchRowSx,
} from '../../referrals/components/referral-queue-styles';
import { listTimestamp } from '../conversation-labels';

export interface QueueRow {
  id: string;
  name: string;
  /** Searched with the name. */
  phone: string;
  at: string;
  line: string;
  badge: Parameters<typeof AgentPill>[0];
  foot: string[];
  icon: MaterialSymbolName;
  /** Drawn in the problem colour: someone has to act now. */
  problem?: boolean;
  /** Which views it shows in, besides All. */
  view: string;
}

/** The left list of an agent's screen: a search, the views with their counts, and one card per item. Rows come in order. */
export default function AgentQueueList({ label, rows, views, selected, onSelect }: {
  label: string;
  rows: QueueRow[];
  /** The first view shows every row. */
  views: { id: string; label: string }[];
  selected?: string;
  onSelect: (id: string) => void;
}) {
  const [view, setView] = useState(views[0].id);
  const [query, setQuery] = useState('');
  const inView = (row: QueueRow, id: string) => id === views[0].id || row.view === id;
  const shown = rows.filter((row) => inView(row, view) && `${row.name} ${row.phone}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <Box sx={searchRowSx}>
        <Box sx={searchInputSx}>
          <CustomSearchFilter textData={{ placeholder: 'Search by Name, Phone No' }} width="100%" hasStartSearchIcon onSearch={setQuery} />
        </Box>
      </Box>
      <Box role="group" aria-label={`${label} views`} sx={chipsRowSx}>
        {views.map(({ id, label: name }) => (
          <Box key={id} component="button" type="button" aria-pressed={id === view} sx={chipSx(id === view)} onClick={() => setView(id)}>
            {name} ({rows.filter((row) => inView(row, id)).length})
          </Box>
        ))}
      </Box>
      <Box sx={listSx}>
        {shown.length ? null : <Typography sx={listEmptySx}>Nothing here.</Typography>}
        {shown.map((row) => (
          <Box key={row.id} component="button" type="button" aria-current={row.id === selected || undefined} sx={cardSx(row.id === selected)} onClick={() => onSelect(row.id)}>
            <Box component="span" aria-hidden sx={faxGlyphSx(row.problem ? 'problem' : 'new')}>
              <MaterialSymbol name={row.problem ? 'error' : row.icon} size={16} />
            </Box>
            <Box sx={cardBodySx}>
              <Box sx={cardTopSx}>
                <Box component="span" className="card-text" sx={cardNameSx}>{row.name || row.phone}</Box>
                <Box component="span" sx={cardWhenSx}>{listTimestamp(row.at)}</Box>
              </Box>
              <Box className="card-text" sx={cardLineSx(false)}>{row.line}</Box>
              <Box sx={cardFootSx}>
                <AgentPill {...row.badge} />
                {row.foot.map((text) => <span key={text}>{text}</span>)}
              </Box>
            </Box>
          </Box>
        ))}
      </Box>
    </>
  );
}
