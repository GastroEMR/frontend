import { useState } from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import ToggleOnOutlinedIcon from '@mui/icons-material/ToggleOnOutlined';
import {
  ConfirmationPopUp,
  DataTable,
  ListEmptyState,
  type DataTableColumn,
} from '../../../../components/common';
import { ActionMenu } from '../../../../components/common/action-menu';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { palette } from '../../../../theme/palette';
import type { PortalPaymentCard } from '../../../../sdk/schemas';
import PortalTag from '../../components/portal-tag';
import {
  usePatientCards,
  useEditCard,
  useRemoveCard,
} from '../hooks/use-patient-profile';
import { useProfileOutletContext } from '../profile-outlet-context';
import { CardTableSkeleton } from './profile-skeletons';

/**
 * Card Details — the cards the practice holds for this record.
 *
 * ⚠ THIS SCREEN USED TO RENDER FIXTURES while `GET .../profile/cards/` and its
 * hook both already existed, unused. The rows are real now.
 *
 * WHAT "ADD A CARD" MEANS HERE. The number, expiry and CVC are typed into
 * Stripe's own card field (`StripeCardDialog`, opened by the Profile page) and
 * never reach this system; the row we keep is brand, last four, expiry and
 * cardholder, read back from Stripe, plus the `pm_…` in `processor_token` so
 * Collect Payment can charge it.
 *
 * The writes a patient gets: record a card, keep its name and expiry current,
 * choose which one is charged, mark one no longer in use, and take one off.
 */
export default function CardDetailsTab() {
  const { cards, isLoading, isError } = usePatientCards();
  const { showError, showSuccess, snackbar } = useSnackbar();
  /** The card awaiting a "yes, remove it" — nothing is deleted on one click. */
  const [pendingRemoval, setPendingRemoval] = useState<PortalPaymentCard | null>(null);

  const { onEditCard } = useProfileOutletContext();
  const edit = useEditCard(
    (response) => {
      const saved = response.data as PortalPaymentCard | undefined;
      showSuccess(
        saved?.status === 'Inactive'
          ? 'Card marked as inactive successfully.'
          : saved?.is_default
            ? 'Card marked as default successfully.'
            : 'Card marked as active successfully.',
      );
    },
    showError,
  );
  const remove = useRemoveCard(
    () => {
      setPendingRemoval(null);
      showSuccess('Card deleted successfully.');
    },
    // The dialog closes on failure too, rather than sitting open over an error
    // it cannot explain — the snackbar carries the reason. Done in the
    // callback, not an effect: an effect that calls `setState` synchronously
    // cascades a second render, and `react-hooks/set-state-in-effect` refuses
    // it. The mutation already has the right moment to hand.
    (message) => {
      setPendingRemoval(null);
      showError(message);
    },
  );

  if (isLoading) return <CardTableSkeleton />;

  if (isError) {
    return (
      <ListEmptyState
        icon="warning"
        title="Could not load your cards"
        text="Something went wrong fetching the cards on your record. Try again in a moment."
      />
    );
  }

  const columns: DataTableColumn<PortalPaymentCard>[] = [
    {
      id: 'number',
      label: 'Card Number',
      width: '40%',
      render: (card) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <Box
            sx={{
              flexShrink: 0,
              px: 0.75,
              py: 0.25,
              border: `1px solid ${palette.neutral['20']}`,
              borderRadius: 0.5,
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: palette.text.primary,
            }}
          >
            {card.brand}
          </Box>
          {/* Monospace so the masked groups line up down the column — in a
              proportional face the dots stagger row to row. */}
          <Box
            component="span"
            sx={{ fontFamily: 'monospace', fontSize: 14, color: palette.text.primary }}
          >
            •••• •••• •••• {card.last_four}
          </Box>
          <Tooltip title="Only the last four digits are kept on file. The full card number is never stored, so it cannot be shown.">
            <InfoOutlinedIcon sx={{ fontSize: 16, color: palette.neutral['40'], cursor: 'pointer' }} />
          </Tooltip>
          {card.is_default && <PortalTag label="Default" tone="positive" />}
        </Box>
      ),
    },
    {
      id: 'holder',
      label: 'Cardholder Name',
      width: '25%',
      render: (card) => (
        <Typography
          sx={{
            fontSize: 14,
            color: palette.text.secondary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {card.cardholder_name || '—'}
        </Typography>
      ),
    },
    {
      id: 'expiry',
      label: 'Expires',
      width: '15%',
      render: (card) => (
        <Typography sx={{ fontSize: 14, color: palette.text.secondary }}>
          {String(card.expiry_month).padStart(2, '0')}-{card.expiry_year}
        </Typography>
      ),
    },
    {
      id: 'status',
      label: 'Status',
      width: '12%',
      render: (card) => (
        <PortalTag
          label={card.status}
          tone={card.status === 'Active' ? 'positive' : 'negative'}
        />
      ),
    },
    {
      id: 'action',
      label: 'Action',
      width: '8%',
      render: (card) => (
        <ActionMenu
          items={[
            // Same icons as the desk's Card Info menu.
            { label: 'Edit', icon: <EditOutlinedIcon />, onClick: () => onEditCard(card) },
            // Absent, not disabled, on the card that already IS the default: a
            // greyed row invites a click that can never do anything. An
            // inactive card cannot be the default either — the API says so.
            ...(card.is_default || card.status !== 'Active'
              ? []
              : [
                  {
                    label: 'Set as default',
                    icon: <StarOutlineIcon />,
                    disabled: edit.isPending,
                    onClick: () =>
                      edit.mutate({ cardUuid: card.uuid, data: { is_default: true } }),
                  },
                ]),
            {
              label: card.status === 'Active' ? 'Mark as inactive' : 'Mark as active',
              icon: <ToggleOnOutlinedIcon />,
              disabled: edit.isPending,
              onClick: () =>
                edit.mutate({
                  cardUuid: card.uuid,
                  data: { status: card.status === 'Active' ? 'INACTIVE' : 'ACTIVE' },
                }),
            },
            {
              label: 'Remove card',
              icon: <DeleteOutlineIcon />,
              disabled: remove.isPending,
              onClick: () => setPendingRemoval(card),
              color: palette.negative.main,
            },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <DataTable<PortalPaymentCard>
        columns={columns}
        rows={cards}
        getRowKey={(card) => card.uuid}
        minWidth={720}
      />

      <ConfirmationPopUp
        open={pendingRemoval !== null}
        onClose={() => setPendingRemoval(null)}
        onConfirm={() =>
          pendingRemoval && remove.mutate({ cardUuid: pendingRemoval.uuid })
        }
        destructive
        title="Remove Card?"
        confirmLabel="Remove card"
        loading={remove.isPending}
        message="Are you sure you want to remove this card? The practice will no longer have it on file for you."
      />

      {snackbar}
    </>
  );
}
