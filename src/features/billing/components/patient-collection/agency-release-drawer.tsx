import { useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomCheckbox, CustomDrawer, DrawerFormFooter } from '../../../../components/common';
import { formatDate } from '../../../../lib/formatters';
import type { CollectionRow } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCollectionAccount, useCollectionActions } from '../../hooks/use-collections';
import { apiMessage, money } from '../billing-format';
import AgencyTrail, { AgencySentChip } from './agency-trail';
import { pickableCharges, pickedTotal } from './patient-collection-data';

/**
 * Remove from Agency, as a drawer beside Send to Agency (`AgencyDrawer`): tick the invoices that come back, each
 * with the agency and CR code it is under. Paying the last invoice that is with the agency takes the patient out
 * of it on its own, so removal is only for a hand-off made in error. Mount it only while open.
 */
export default function AgencyReleaseDrawer({ row, onClose, success }: {
  row: CollectionRow;
  onClose: () => void;
  success: (message: string) => void;
}) {
  const { account, isLoading } = useCollectionAccount(row.patient);
  const { release } = useCollectionActions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const charges = account ? pickableCharges(account.charges, 'release') : [];
  // Until the staff touches a box, every invoice that can be picked is picked.
  const chosen = picked ?? charges.map((c) => c.invoice);
  const allChosen = charges.length > 0 && chosen.length === charges.length;
  const toggle = (invoice: string, on: boolean) => setPicked(on ? [...chosen, invoice] : chosen.filter((u) => u !== invoice));

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFailure(null);
    setSaving(true);
    try {
      await release.mutateAsync({ uuid: row.patient, data: { invoices: chosen, note: '' } });
      success(`${chosen.length} invoice(s) taken back from the agency for ${row.name}.`);
      onClose();
    } catch (err) {
      setFailure(apiMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomDrawer open title="Remove from Agency" onClose={onClose}>
      <form onSubmit={(e) => void confirm(e)} noValidate>
        <Typography component="div" sx={{ fontSize: 14, mb: 2 }}>
          Select the invoices of <strong>{row.name}</strong> to take back from the agency.
        </Typography>
        {isLoading ? (
          <Skeleton variant="rounded" height={120} />
        ) : !charges.length ? (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>No invoice is with the agency.</Typography>
        ) : (
          <>
            {/* One button for the whole list: ticks every invoice, or clears them all. */}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
              <CustomButton variant="outline" size="sm" onClick={() => setPicked(allChosen ? [] : charges.map((c) => c.invoice))}>
                {allChosen ? 'Unselect all' : 'Select all'}
              </CustomButton>
            </Box>
            {charges.map((c) => (
              <Box key={c.invoice} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, py: 1.25, borderBottom: `1px solid ${palette.divider}` }}>
                <Box sx={{ mt: '3px', display: 'flex' }}><CustomCheckbox showText={false} aria-label={`Remove ${c.number}`} checked={chosen.includes(c.invoice)} onChange={(on) => toggle(c.invoice, on)} /></Box>
                {/* The invoice's text toggles it too, not only the small box. Number and amount share the checkbox's line. */}
                <Box onClick={() => toggle(c.invoice, !chosen.includes(c.invoice))} sx={{ flex: 1, minWidth: 0, cursor: 'pointer', userSelect: 'none' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, minHeight: 24 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}><Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{c.number}</Typography><AgencySentChip charge={c} /></Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{money(c.amount, { symbol: true })}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{formatDate(c.date)} · {c.entity} · {c.age}d</Typography>
                  <AgencyTrail charge={c} />
                </Box>
              </Box>
            ))}
          </>
        )}
        <Typography sx={{ mt: 1.5, fontSize: 13, fontWeight: 600 }}>Selected: {money(pickedTotal(charges, chosen).toFixed(2), { symbol: true })}</Typography>
        <DrawerFormFooter error={failure} isSaving={saving} saveLabel="Remove from Agency" saveDisabled={isLoading || !chosen.length} onCancel={onClose} />
      </form>
    </CustomDrawer>
  );
}
