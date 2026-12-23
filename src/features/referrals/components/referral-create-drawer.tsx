import { useState } from 'react';
import { Box } from '@mui/material';
import { CustomDrawer, CustomRadio } from '../../../components/common';
import type { ReferralChannel } from '../types';
import { channelRowSx } from './referral-create-drawer-styles';
import ReferralSendEmailForm from './referral-send-email-form';
import ReferralSendFaxForm from './referral-send-fax-form';

/** Right-side drawer for Create Document Out: SRFax's Send a Fax, or Send an Email. */
export default function ReferralCreateDrawer({
  onClose,
  onSent,
}: {
  onClose: () => void;
  onSent: (message: string, channel: ReferralChannel, sentUuid?: string) => void;
}) {
  const [channel, setChannel] = useState<ReferralChannel>('fax');
  const channelRow = (
    <Box sx={channelRowSx}>
      <CustomRadio label="Fax" checked={channel === 'fax'} onChange={() => setChannel('fax')} />
      <CustomRadio label="Email" checked={channel === 'email'} onChange={() => setChannel('email')} />
    </Box>
  );

  return (
    <CustomDrawer
      open
      title="Create Document Out"
      onClose={onClose}
      closeOnBackdropClick
      drawerWidth={{ xs: '100vw', md: '40rem' }}
      contentSx={{
        // The drawer's content area stays the scroller (bar hidden); the
        // form's footer sits in the drawer's fixed footer below it.
        mt: 0,
        px: 0,
        pb: 0,
        minHeight: 0,
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      {/* Channel decides which form you are even filling in — remount on switch. */}
      {channel === 'fax' ? (
        <ReferralSendFaxForm key="fax" channelRow={channelRow} onClose={onClose} onSent={(message, uuid) => onSent(message, 'fax', uuid)} />
      ) : (
        <ReferralSendEmailForm key="email" channelRow={channelRow} onClose={onClose} onSent={(message, uuid) => onSent(message, 'email', uuid)} />
      )}
    </CustomDrawer>
  );
}
