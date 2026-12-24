import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CustomSearchFilter, MaterialSymbol } from '../../../components/common';
import { AgentPill } from '../../referrals/components/referral-badges';
import { faxGlyphSx } from '../../referrals/components/referral-fax-styles';
import {
  cardBodySx, cardFootSx, cardLineSx, cardNameSx, cardSx, cardTopSx, cardWhenSx, chipSx, chipsRowSx, listEmptySx, listSx, searchInputSx, searchRowSx,
} from '../../referrals/components/referral-queue-styles';
import { listTimestamp } from '../conversation-labels';
import type { Voicemail } from '../data/voicemail-data';
import { CATEGORY } from '../data/voicemail-data';
import { lengthOf } from '../hooks/use-playback';
import {
  inOrder, VOICEMAIL_BADGE, VOICEMAIL_VIEWS, VOICEMAILS, voicemailStatus, type VoicemailState, type VoicemailView,
} from '../hooks/use-voicemail';

/** The messages, urgent ones first, with where the agent stands with each. */
export default function VoicemailList({ state, selected, onSelect }: { state: VoicemailState; selected?: string; onSelect: (id: string) => void }) {
  const [view, setView] = useState<VoicemailView>('all');
  const [query, setQuery] = useState('');
  const inView = (voicemail: Voicemail, id: VoicemailView) => {
    const has = VOICEMAIL_VIEWS.find((row) => row.id === id)?.has;
    return !has || has.includes(voicemailStatus(voicemail, state));
  };
  const rows = inOrder(VOICEMAILS, state).filter((row) => inView(row, view)
    && `${voicemailStatus(row, state) === 'working' ? '' : row.name} ${row.phone}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <Box sx={searchRowSx}>
        <Box sx={searchInputSx}>
          <CustomSearchFilter textData={{ placeholder: 'Search by Name, Phone No' }} width="100%" hasStartSearchIcon onSearch={setQuery} />
        </Box>
      </Box>
      <Box role="group" aria-label="Voicemail views" sx={chipsRowSx}>
        {VOICEMAIL_VIEWS.map(({ id, label }) => (
          <Box key={id} component="button" type="button" aria-pressed={id === view} sx={chipSx(id === view)} onClick={() => setView(id)}>
            {label} ({VOICEMAILS.filter((row) => inView(row, id)).length})
          </Box>
        ))}
      </Box>
      <Box sx={listSx}>
        {rows.length ? null : <Typography sx={listEmptySx}>No voicemails here.</Typography>}
        {rows.map((row) => {
          const status = voicemailStatus(row, state);
          // Nobody has a name until the agent has written the message out.
          const known = status !== 'working';
          return (
            <Box
              key={row.id}
              component="button"
              type="button"
              aria-current={row.id === selected || undefined}
              sx={cardSx(row.id === selected, !state.opened[row.id] && !row.handledBy)}
              onClick={() => onSelect(row.id)}
            >
              <Box component="span" aria-hidden sx={faxGlyphSx(status === 'urgent' ? 'problem' : 'new')}>
                <MaterialSymbol name={status === 'urgent' ? 'error' : 'mic'} size={16} />
              </Box>
              <Box sx={cardBodySx}>
                <Box sx={cardTopSx}>
                  <Box component="span" className="card-text" sx={cardNameSx}>{(known && row.name) || row.phone}</Box>
                  <Box component="span" sx={cardWhenSx}>{listTimestamp(row.received)}</Box>
                </Box>
                <Box className="card-text" sx={cardLineSx(false)}>{known ? row.reason : 'New voicemail'}</Box>
                <Box sx={cardFootSx}>
                  <AgentPill {...VOICEMAIL_BADGE[status]} />
                  {known ? <span>{CATEGORY[row.category]}</span> : null}
                  <span>{lengthOf(row.lines)}</span>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </>
  );
}
