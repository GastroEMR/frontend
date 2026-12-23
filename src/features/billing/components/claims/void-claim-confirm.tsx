import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Typography } from '@mui/material';
import { CardSkeleton, ConfirmationPopUp, CustomLabel, LookupDeniedHint } from '../../../../components/common';
import { RHFInput } from '../../../../components/common/rhf-wrappers';
import type { ClaimDetail, ClaimList, Correct } from '../../../../sdk/schemas';
import { useClaimActions, useClaimIcn } from '../../hooks/use-claims';
import { apiMessage } from '../billing-format';
import { buildVoidClaimSchema, PAYER_CLAIM_NUMBER, PAYER_CLAIM_NUMBER_MAX, type VoidClaimValues } from './void-claim-schema';

/**
 * Void Claim: sends a void (frequency 8) of a claim the payer has on file. The payer needs its claim number (ICN):
 * the claim's own when it has one, else the one typed here from the EOB or payer portal (it goes on the void copy,
 * never the original). Mount it only while open; it awaits the void and shows the API's refusal in place.
 */
export default function VoidClaimConfirm({ claim, onVoided, onClose }: {
  claim: ClaimList;
  onVoided: (created: ClaimDetail) => void;
  onClose: () => void;
}) {
  const actions = useClaimActions();
  const { icn, icnOnFile, isLoading, denied } = useClaimIcn(claim.uuid);
  const [failure, setFailure] = useState<string | null>(null);
  // Optional until the claim is read: a refused read leaves the API to say whether the ICN is needed.
  const required = icnOnFile === false;
  const { control, handleSubmit, trigger, formState: { isSubmitting, isSubmitted } } = useForm<VoidClaimValues>({
    resolver: zodResolver(buildVoidClaimSchema(!required)),
    defaultValues: { payerClaimNumber: '' },
  });
  // The rule changes once the claim is read: re-check what was already shown as an error.
  useEffect(() => { if (isSubmitted) void trigger(); }, [required, isSubmitted, trigger]);

  const confirm = handleSubmit(async ({ payerClaimNumber }) => {
    setFailure(null);
    const body: Correct = { frequency_code: '8', payer_claim_number: payerClaimNumber };
    try {
      const { data } = await actions.correct.mutateAsync({ uuid: claim.uuid, data: body });
      onVoided(data);
    } catch (e) {
      setFailure(apiMessage(e));
    }
  });

  const name = claim.claim_number ?? 'this claim';
  return (
    <ConfirmationPopUp
      open
      title="Void Claim?"
      confirmLabel="Void"
      destructive
      loading={isSubmitting}
      confirmDisabled={isLoading}
      errorMessage={failure}
      onClose={onClose}
      onConfirm={() => void confirm()}
      message={(
        <Box sx={{ textAlign: 'left' }}>
          <Typography component="div" sx={{ fontSize: 14, mb: 1.5 }}>
            Send a void of {name} to the payer? A new void claim is created for you to submit, and {name} moves to
            Corrected Claim.
          </Typography>
          {isLoading ? <CardSkeleton fields={1} /> : icnOnFile ? (
            <Typography sx={{ fontSize: 14 }}>
              {PAYER_CLAIM_NUMBER}: <strong>{icn}</strong>
            </Typography>
          ) : (
            <>
              <CustomLabel label={PAYER_CLAIM_NUMBER} isRequired={required} />
              <RHFInput<VoidClaimValues>
                name="payerClaimNumber"
                control={control}
                placeholder="Payer ICN from the EOB or payer portal"
                maxLength={PAYER_CLAIM_NUMBER_MAX}
              />
              {denied && <LookupDeniedHint thing="this claim's payer claim number" />}
            </>
          )}
        </Box>
      )}
    />
  );
}
