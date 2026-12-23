import { Tooltip } from '@mui/material';
import { CustomButton, MaterialSymbol } from '../../../components/common';

/**
 * Join Call for a telehealth visit, on its note: opens the provider's meeting link in a new tab,
 * so the note stays open (and unsaved typing is not lost) behind it.
 */
export default function JoinCallControl({ link }: { link: string }) {
  return (
    <Tooltip title={link ? '' : 'No meeting link on this visit. Add it from Edit Appointment.'}>
      {/* span: a disabled button fires no hover, so the tooltip needs a wrapper */}
      <span>
        <CustomButton
          size="sm"
          icon={<MaterialSymbol name="videocam" size={16} />}
          disabled={!link}
          onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}
        >
          Join Call
        </CustomButton>
      </span>
    </Tooltip>
  );
}
