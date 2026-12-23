import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomDialog, CustomInput, ListEmptyState, UserAvatar } from '../../../../components/common';
import { useDebouncedValue } from '../../../../hooks/use-debounced-value';
import { palette } from '../../../../theme/palette';
import { useCareTeam } from '../hooks/use-patient-messages';
import { nameParts } from '../utils/thread-format';

interface NewMessageDialogProps {
  open: boolean;
  onClose: () => void;
  onPick: (recipientId: string) => Promise<void>;
  starting: boolean;
}

/** Pick someone on the care team to open a thread with. Practice people only — never another patient. */
export default function NewMessageDialog({ open, onClose, onPick, starting }: NewMessageDialogProps) {
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim(), 500);
  const { people, isLoading } = useCareTeam(term, open);

  const close = () => {
    setSearch('');
    onClose();
  };

  const pick = async (id: string) => {
    if (starting) return;
    try {
      await onPick(id);
      close();
    } catch {
      // Toasted by the hook; the dialog stays so they can try someone else.
    }
  };

  return (
    <CustomDialog title="New Message" open={open} onClose={close} width={440}>
      <Box sx={{ display: 'grid', gap: 1.5 }}>
        <CustomInput
          name="care-team-search"
          placeholder="Search the care team"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          hasStartSearchIcon
          bgWhite
        />
        <Box sx={{ maxHeight: '50vh', overflowY: 'auto', mx: -1 }} aria-busy={isLoading}>
          {isLoading ? (
            [0, 1, 2, 3].map((index) => (
              <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1, py: 1 }}>
                <Skeleton variant="circular" width={36} height={36} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton width="50%" height={18} />
                  <Skeleton width="30%" height={14} />
                </Box>
              </Box>
            ))
          ) : people.length === 0 ? (
            <ListEmptyState icon="group" title="No one matches" text="Try a different name." />
          ) : (
            people.map((person) => {
              const { firstName, lastName } = nameParts(person.name);
              return (
                <Box
                  key={person.id}
                  component="button"
                  type="button"
                  disabled={starting}
                  onClick={() => void pick(person.id)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    width: '100%',
                    textAlign: 'left',
                    px: 1,
                    py: 1,
                    border: 0,
                    borderRadius: 1.5,
                    backgroundColor: 'transparent',
                    cursor: starting ? 'default' : 'pointer',
                    fontFamily: 'inherit',
                    '&:hover': { backgroundColor: palette.neutral['05'] },
                  }}
                >
                  <UserAvatar src={person.avatar_url} firstName={firstName} lastName={lastName} size={36} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>{person.name}</Typography>
                    {person.job_role && (
                      <Typography noWrap sx={{ fontSize: 12, color: palette.text.secondary }}>{person.job_role}</Typography>
                    )}
                  </Box>
                </Box>
              );
            })
          )}
        </Box>
      </Box>
    </CustomDialog>
  );
}
