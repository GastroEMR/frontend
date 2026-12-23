import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Skeleton, Typography } from '@mui/material';
import { CustomButton, CustomCheckbox, CustomDrawer, CustomLabel, DrawerFormFooter } from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import { formatDate } from '../../../../lib/formatters';
import type { CollectionCharge, CollectionRow } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useCollectionAccount, useCollectionActions } from '../../hooks/use-collections';
import { apiMessage, money } from '../billing-format';
import AgencyTrail, { AgencySentChip } from './agency-trail';
import { agencySchema, type AgencyFormValues } from './agency-schema';
import { handOffPlan, pickableCharges, pickedTotal, sentAgencies } from './patient-collection-data';

const dollars = (n: number) => money(n.toFixed(2), { symbol: true });

/**
 * Send to Agency, as a drawer: the invoices already sent (with the agency and CR code each is under) and the new
 * ones, then the agency's name and email. Ticking a sent invoice and keeping its agency's address resends it under
 * the same CR code; naming another agency moves it, under a new one. Mount it only while open.
 */
export default function AgencyDrawer({ row, onClose, success }: { row: CollectionRow; onClose: () => void; success: (message: string) => void }) {
  const { account, isLoading } = useCollectionAccount(row.patient);
  const { agency } = useCollectionActions();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const charges = account ? pickableCharges(account.charges, 'send') : [];
  const sent = charges.filter((c) => c.with_agency);
  const unsent = charges.filter((c) => !c.with_agency);
  // Until the staff touches a box, the new invoices are picked; a sent one is only ever picked on purpose.
  const chosen = picked ?? unsent.map((c) => c.invoice);
  const allChosen = charges.length > 0 && chosen.length === charges.length;
  const { control, handleSubmit, setValue, formState: { isSubmitting } } = useForm<AgencyFormValues>({
    resolver: zodResolver(agencySchema),
    defaultValues: { agency: '', email: '' },
  });
  const email = useWatch({ control, name: 'email' });
  const plan = handOffPlan(charges, chosen, email);
  const toggle = (invoice: string, on: boolean) => setPicked(on ? [...chosen, invoice] : chosen.filter((u) => u !== invoice));

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      const { data: event } = await agency.mutateAsync({ uuid: row.patient, data: { invoices: chosen, note: values.agency, agency_email: values.email } });
      const what = `${row.name}'s ${dollars(pickedTotal(charges, chosen))}`;
      success(event.channel === 'email'
        ? `${what} ${plan.fresh.length + plan.moved.length ? 'referred' : 'resent'} to ${values.agency}; the referral PDF was emailed to ${values.email}.`
        : `${what} ${plan.fresh.length + plan.moved.length ? 'referred' : 'resent'} to ${values.agency}, but the referral email could not be sent to ${values.email}.`);
      onClose();
    } catch (e) {
      setFailure(apiMessage(e));
    }
  });

  // Each group is its own bordered card with a tinted header, so New and Already sent read as two lists.
  const section = (title: string, tint: string, list: CollectionCharge[]) => list.length > 0 && (
    <Box sx={{ mb: 2.5, border: `1px solid ${palette.divider}`, borderRadius: '10px', overflow: 'hidden' }}>
      <Box sx={{ px: 1.5, py: 1, backgroundColor: tint, borderBottom: `1px solid ${palette.divider}` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700 }}>{title}</Typography>
          <Box sx={{ px: 1, borderRadius: '10px', fontSize: 12, fontWeight: 600, backgroundColor: palette.background.default, border: `1px solid ${palette.divider}` }}>{list.length}</Box>
        </Box>
      </Box>
      {list.map((c, i) => (
        <Box key={c.invoice} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 1.5, py: 1.25, borderTop: i ? `1px solid ${palette.divider}` : 'none' }}>
          <Box sx={{ mt: '3px', display: 'flex' }}><CustomCheckbox showText={false} aria-label={`Send ${c.number}`} checked={chosen.includes(c.invoice)} onChange={(on) => toggle(c.invoice, on)} /></Box>
          <Box onClick={() => toggle(c.invoice, !chosen.includes(c.invoice))} sx={{ flex: 1, minWidth: 0, cursor: 'pointer', userSelect: 'none' }}>
            {/* Number and amount share the checkbox's line; the details hang below. */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, minHeight: 24 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}><Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{c.number}</Typography><AgencySentChip charge={c} /></Box>
              <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{money(c.amount, { symbol: true })}</Typography>
            </Box>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{formatDate(c.date)} · {c.entity} · {c.age}d</Typography>
            <AgencyTrail charge={c} />
          </Box>
        </Box>
      ))}
    </Box>
  );

  const parts = [
    plan.fresh.length && `${plan.fresh.length} new`,
    plan.moved.length && `${plan.moved.length} sent to a different agency`,
    plan.resend.length && `${plan.resend.length} resent to the same agency`,
  ].filter(Boolean).join(' · ');

  return (
    <CustomDrawer open title="Send to Agency" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <Typography component="div" sx={{ fontSize: 14, mb: 2 }}>
          Select the invoices of <strong>{row.name}</strong> to hand to a collection agency, or to send again. The patient cannot be scheduled while any of them is open.
        </Typography>
        {isLoading ? (
          <Skeleton variant="rounded" height={120} />
        ) : !charges.length ? (
          <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>No invoice has a balance to send.</Typography>
        ) : (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
              <CustomButton variant="outline" size="sm" onClick={() => setPicked(allChosen ? [] : charges.map((c) => c.invoice))}>
                {allChosen ? 'Unselect all' : 'Select all'}
              </CustomButton>
            </Box>
            {section('New invoices', palette.primary['00'], unsent)}
            {section('Already sent', palette.stroke['02'], sent)}
          </>
        )}
        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Selected: {dollars(pickedTotal(charges, chosen))}</Typography>
        {parts && <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>{parts}</Typography>}
        <Box sx={{ mt: 2, display: 'grid', gap: 1.5 }}>
          {sentAgencies(charges).length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              <Typography sx={{ fontSize: 12, color: palette.text.secondary, width: '100%' }}>Use an agency from this account:</Typography>
              {sentAgencies(charges).map((a) => (
                <CustomButton key={a.email} variant="outline" size="sm" onClick={() => { setValue('agency', a.name, { shouldValidate: true }); setValue('email', a.email, { shouldValidate: true }); }}>
                  {a.name || a.email}
                </CustomButton>
              ))}
            </Box>
          )}
          <Box>
            <CustomLabel label="Agency Name" isRequired />
            <RHFInput<AgencyFormValues> name="agency" control={control} placeholder="Agency Name" />
          </Box>
          <Box>
            <CustomLabel label="Agency Email" isRequired />
            <RHFInput<AgencyFormValues> name="email" control={control} placeholder="collections@agency.com" />
            <Typography sx={{ mt: 0.5, fontSize: 12, color: palette.text.secondary }}>
              A PDF with the patient&apos;s details and the selected invoices is emailed here.
            </Typography>
          </Box>
        </Box>
        <DrawerFormFooter
          error={failure}
          isSaving={isSubmitting}
          saveLabel={plan.resend.length && !plan.fresh.length && !plan.moved.length ? 'Resend to Agency' : 'Send to Agency'}
          saveDisabled={isLoading || !chosen.length}
          onCancel={onClose}
        />
      </form>
    </CustomDrawer>
  );
}
