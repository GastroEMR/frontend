import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import { CustomButton, CustomDialog } from '../../../../components/common';
import { formatMoney } from '../../../../lib/formatters';
import type { RemitClaim } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';
import { useRemitDetail } from '../../hooks/use-remits';
import { apiMessage } from '../billing-format';
import { mutedTextSx } from '../claims/claim-editor-styles';
import { PatientShare } from './post-era';
import { emptyPostEra, hasPatientShare, postEraSchema, toRemitClaimPost, type PostEraValues } from './post-era-schema';

/**
 * Post Remit: every matched, unposted claim on the remit by the posting rules, after the biller
 * decides what happens to the patient responsibility the ERA reports — bill the patients
 * (it goes on their invoices) or write it off with a reason.
 */
export default function PostRemitDialog({ uuid, claims, only, onClose, success, error }: {
  uuid: string;
  /** The claims this post will move. */
  claims: readonly RemitClaim[];
  /** The ticked claims' uuids; omitted posts every matched one. */
  only?: string[];
  onClose: () => void;
  success: (message: string) => void;
  error: (message: string) => void;
}) {
  const { post } = useRemitDetail(uuid);
  const withSecondary = claims.filter((rc) => rc.secondary_payer).length;
  const { control, handleSubmit } = useForm<PostEraValues>({ resolver: zodResolver(postEraSchema), defaultValues: emptyPostEra(withSecondary > 0) });
  const share = claims.reduce((sum, rc) => sum + Number(rc.patient_responsibility), 0);
  // Something to decide: a patient share, or a CO-197 style denial a claim with a secondary can send on.
  const open = claims.some((rc) => hasPatientShare(rc, !!rc.secondary_payer));

  const submit = handleSubmit(async (values) => {
    try {
      // Post Remit asks no credit question, so the per-claim body's `use_credit` (nullable there) never applies here.
      const { patient_responsibility, note } = toRemitClaimPost(values);
      await post.mutateAsync({ uuid, data: { patient_responsibility, note, ...(only && { claims: only }) } });
      success(values.patientResponsibility === 'secondary'
        ? `${claims.length} claim(s) posted. ${withSecondary} sent on to the secondary insurance (Claims → New).`
        : `${claims.length} claim(s) posted.`);
      onClose();
    } catch (e) {
      error(apiMessage(e));
    }
  });

  return (
    <CustomDialog title={only ? `Post Selected Claims (${claims.length})` : 'Post Remit'} open onClose={() => !post.isPending && onClose()} width={{ xs: '100%', sm: 640 }}>
      <Box component="form" noValidate onSubmit={(e) => void submit(e)}>
        <Typography sx={{ ...mutedTextSx, mb: 1.5 }}>
          Posts {claims.length} claim(s) as the payer sent them. Patient responsibility on the ERA: {formatMoney(share, { symbol: true })}.
        </Typography>
        <PatientShare
          control={control}
          settled={!open}
          secondary={withSecondary ? `${withSecondary} of ${claims.length} claim(s) have a secondary insurance and get a secondary claim: the full charges, with the primary's paid amount and adjustments (COB), so the secondary pays toward the patient responsibility left and any "not this payer" denial such as CO-197 (no authorization). The patient is billed only after the secondary answers; the rest are billed to the patient now.` : undefined}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, pt: 2, borderTop: `1px solid ${palette.neutral['10']}` }}>
          <CustomButton variant="outline" disabled={post.isPending} onClick={onClose}>Cancel</CustomButton>
          <CustomButton type="submit" loading={post.isPending}>Post</CustomButton>
        </Box>
      </Box>
    </CustomDialog>
  );
}
