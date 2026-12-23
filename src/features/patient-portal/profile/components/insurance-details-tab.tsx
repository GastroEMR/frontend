import { useState } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import {
  ConfirmationPopUp,
  CustomButton,
  ListEmptyState,
  MaterialSymbol,
} from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { palette } from '../../../../theme/palette';
import { formatDate, formatPhone } from '../../../../lib/formatters';
import {
  CoverageOrderEnum,
  RelationshipToInsuredEnum,
  type PatientMeInsurance,
} from '../../../../sdk/schemas';
import {
  useEditInsurance,
  usePatientInsurances,
  useRemoveInsurance,
} from '../hooks/use-patient-profile';
import { useProfileOutletContext } from '../profile-outlet-context';
import { InsuranceCardSlot } from '../../../../components/common';
import { getPatientPortalProfileInsurancesCardRetrieveUrl } from '../../../../sdk/patient-portal';
import { InsuranceSkeleton } from './profile-skeletons';
import { formatAddress } from '../utils/format-address';
import { copay, present, type Fact } from '../utils/insurance-facts';

/**
 * ONE `Label:  Value` pair, laid out as the reference draws it.
 *
 * Label and value side by side with a colon, not stacked: three columns of
 * pairs read as a table of facts, which is what an insurance card is. The
 * label column is a fixed track so every value in the card starts at the same
 * x — with `auto` the longest label in each row would set its own column and
 * the values would stagger down the card.
 */
function Pair({ label, value }: { label: string; value: string }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(110px, 150px) 1fr' },
        gap: { xs: 0.25, sm: 1.5 },
        alignItems: 'start',
        minWidth: 0,
      }}
    >
      <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>{label}:</Typography>
      <Typography sx={{ fontSize: 13, fontWeight: 500, color: palette.text.primary, minWidth: 0 }}>
        {value || '—'}
      </Typography>
    </Box>
  );
}

/** The reference's three-across fact grid, collapsing on the way down. */
function PairGrid({ columns = 3, facts }: { columns?: 2 | 3; facts: Fact[] }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, minmax(0, 1fr))',
          lg: `repeat(${columns}, minmax(0, 1fr))`,
        },
        columnGap: 4,
        rowGap: 1.5,
      }}
    >
      {facts.map(([label, value]) => (
        <Pair key={label} label={label} value={value} />
      ))}
    </Box>
  );
}

/**
 * ONE POLICY, in the shape of the reference design.
 *
 * A tinted head carrying the COVERAGE as the title ("Primary Insurance") with
 * its actions at the right; three columns of `Label: Value`; the card
 * photographs in a sunken panel; then, below a rule, who holds the policy.
 *
 * The colours are ours, not the reference's. The mock is drawn in blue; this
 * product's brand is GREEN, so its accents take the `primary` ramp — the pale
 * head from step 00 and the relationship heading from step 80, the same
 * link-text green the rest of the portal uses. Lifting the mock's own hexes
 * would put a second palette in a bundle whose `palette.ts` exists to prevent
 * exactly that, and would leave insurance as the one screen that is not the
 * practice's colour.
 *
 * WHAT IS ABSENT STAYS ABSENT. The essential facts of a policy keep their
 * place and show a dash, because a missing member ID is something a patient
 * should see is missing; everything optional appears only when the practice
 * holds it, and the subscriber block only when somebody other than the patient
 * is on the policy. The screen used to print eleven labels and six dashes.
 */
function PolicyCard({
  policy,
  onEdit,
  onSetPrimary,
  onRemove,
  isBusy,
}: {
  policy: PatientMeInsurance;
  onEdit: () => void;
  onSetPrimary: () => void;
  onRemove: () => void;
  isBusy: boolean;
}) {
  const isSelf = policy.relationship_to_insured === RelationshipToInsuredEnum.SELF;
  const isPrimary = policy.coverage_order === CoverageOrderEnum.PRIMARY;

  // Row-major, three across, exactly as the reference orders them.
  const facts: Fact[] = [
    ['Insurance Type', policy.coverage],
    ['Insurance Name', policy.insurance_name],
    // An insurer not in the practice's list: its Payer ID as the patient typed it.
    ...(policy.other_payer_id ? ([['Payer ID', policy.other_payer_id]] as Fact[]) : []),
    ['Plan Name', policy.insurance_plan],
    ['Payer Type', policy.insurance_type],
    ['Member ID', policy.member_id],
    ['Group ID', policy.group_number],
    ['Group Name', policy.insured_group_name],
    ['Effective Start', policy.effective_start ? formatDate(policy.effective_start) : ''],
    ['Effective End', policy.effective_end ? formatDate(policy.effective_end) : ''],
    ['Payer Phone', formatPhone(policy.payer_phone)],
    ['Office / Specialist Copay', copay(policy.office_copay, policy.specialist_copay)],
  ];

  /** What a claim cannot be built without — these keep their place and a dash. */
  const ESSENTIAL = new Set([
    'Insurance Type', 'Insurance Name', 'Member ID', 'Group ID',
    'Effective Start', 'Effective End',
  ]);
  const shown = facts.filter(([label, value]) => ESSENTIAL.has(label) || value?.trim());

  const subscriberFacts = present([
    ['First Name', policy.subscriber_first_name],
    ['Last Name', policy.subscriber_last_name],
    ['Date of Birth', policy.subscriber_dob ? formatDate(policy.subscriber_dob) : ''],
    ['Gender', policy.subscriber_sex],
    [
      'Address',
      policy.subscriber_same_address
        ? 'Same as patient'
        : formatAddress({
            line1: policy.subscriber_line1, line2: policy.subscriber_line2,
            city: policy.subscriber_city, state: policy.subscriber_state,
            zip: policy.subscriber_zip,
          }),
    ],
  ]);

  return (
    <Box
      component="section"
      sx={{
        backgroundColor: palette.solid.white,
        border: `1px solid ${palette.neutral['10']}`,
        borderRadius: 2,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          flexWrap: 'wrap',
          px: { xs: 2, md: 3 },
          py: 1.5,
          // The reference draws this head blue; the portal's brand is GREEN, so
          // it takes the lightest step of `primary` instead. Copying the mock's
          // blue would make insurance the one screen in the product that is not
          // the practice's colour.
          backgroundColor: palette.primary['00'],
          borderBottom: `1px solid ${palette.neutral['10']}`,
        }}
      >
        <Typography
          component="h2"
          sx={{ fontSize: 15, fontWeight: 600, color: palette.text.primary, minWidth: 0 }}
        >
          {policy.coverage} Insurance
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {/* Only where it can do something. On the primary it would be a
              button whose job is already done. */}
          {!isPrimary && (
            <CustomButton variant="outline" size="sm" onClick={onSetPrimary} disabled={isBusy}>
              Set As Primary
            </CustomButton>
          )}
          <Tooltip title="Remove insurance">
            <IconButton
              aria-label={`Remove ${policy.coverage} insurance`}
              onClick={onRemove}
              disabled={isBusy}
              sx={{ color: palette.text.secondary, '&:hover': { color: palette.negative.main } }}
            >
              <MaterialSymbol name="delete" size={18} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Edit insurance">
            <IconButton
              aria-label={`Edit ${policy.coverage} insurance`}
              onClick={onEdit}
              sx={{ color: palette.text.secondary, '&:hover': { color: palette.primary.dark } }}
            >
              <MaterialSymbol name="edit" size={18} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Box sx={{ px: { xs: 2, md: 3 }, py: 2.5 }}>
        <PairGrid facts={shown} />

        {/* The reference's sunken band. It holds the two card photographs —
            each slot draws its own "Not added yet" when there is none. */}
        <Box
          sx={{
            mt: 3,
            p: 2,
            borderRadius: 1.5,
            backgroundColor: palette.secondary['10'],
            display: 'flex',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <InsuranceCardSlot side="front" url={policy.card_front_url} path={getPatientPortalProfileInsurancesCardRetrieveUrl(policy.uuid, 'front')} />
          <InsuranceCardSlot side="back" url={policy.card_back_url} path={getPatientPortalProfileInsurancesCardRetrieveUrl(policy.uuid, 'back')} />
        </Box>

        <Box sx={{ mt: 3, pt: 3, borderTop: `1px solid ${palette.neutral['10']}` }}>
          <Typography
            component="h3"
            // `primary['80']` is the ramp's link-text step — the reference's
            // blue heading, in the practice's green.
            sx={{ fontSize: 14, fontWeight: 600, color: palette.primary['80'], mb: 1.5 }}
          >
            Patient Relationship with Insurance ({policy.relationship})
          </Typography>

          <PairGrid facts={[['Relationship', policy.relationship]]} />

          {/*
            Hidden entirely on a SELF policy. The subscriber IS the patient and
            the serializer sends blanks rather than repeating their name, so
            these labels used to render four dashes — which reads as missing
            data rather than as "not applicable".
          */}
          {isSelf ? (
            <Typography sx={{ mt: 1.5, fontSize: 13, color: palette.text.secondary }}>
              You are the subscriber on this policy.
            </Typography>
          ) : (
            subscriberFacts.length > 0 && (
              <>
                <Typography
                  sx={{ mt: 2.5, mb: 1.5, fontSize: 13, fontWeight: 600, color: palette.text.primary }}
                >
                  Subscriber Details
                </Typography>
                <PairGrid columns={2} facts={subscriberFacts} />
              </>
            )
          )}
        </Box>
      </Box>
    </Box>
  );
}

/** Insurance Details — one card per policy, primary first. */
export default function InsuranceDetailsTab() {
  const { insurances, isLoading, isError } = usePatientInsurances();
  // The editor drawer belongs to the layout, which owns the tab row it opens
  // from — see `profile-outlet-context`.
  const { onEditPolicy } = useProfileOutletContext();
  const { showError, showSuccess, snackbar } = useSnackbar();
  const [pendingRemoval, setPendingRemoval] = useState<PatientMeInsurance | null>(null);

  const setPrimary = useEditInsurance(
    () => showSuccess('Insurance marked as primary successfully.'),
    showError,
  );
  const remove = useRemoveInsurance(
    () => {
      setPendingRemoval(null);
      showSuccess('Insurance deleted successfully.');
    },
    (message) => {
      setPendingRemoval(null);
      showError(message);
    },
  );

  if (isLoading) return <InsuranceSkeleton />;

  if (isError) {
    return (
      <ListEmptyState
        icon="warning"
        title="Could not load your insurance"
        text="Something went wrong fetching your policies. Try again in a moment."
      />
    );
  }

  if (!insurances.length) {
    return (
      <ListEmptyState
        icon="description"
        title="No insurance on file"
        text="The practice has no insurance recorded for you. Use Add Insurance above, or ask the front desk."
      />
    );
  }

  return (
    <>
      <Box sx={{ display: 'grid', gap: 2 }}>
        {insurances.map((policy) => (
          <PolicyCard
            key={policy.uuid}
            policy={policy}
            onEdit={() => onEditPolicy(policy)}
            // The server demotes whichever policy held the rank, so this can
            // never leave the record with two primaries.
            onSetPrimary={() =>
              setPrimary.mutate({
                policyUuid: policy.uuid,
                data: { coverage_order: CoverageOrderEnum.PRIMARY },
              })
            }
            onRemove={() => setPendingRemoval(policy)}
            isBusy={setPrimary.isPending || remove.isPending}
          />
        ))}
      </Box>

      <ConfirmationPopUp
        open={pendingRemoval !== null}
        onClose={() => setPendingRemoval(null)}
        onConfirm={() =>
          pendingRemoval && remove.mutate({ policyUuid: pendingRemoval.uuid })
        }
        destructive
        title="Remove Insurance?"
        confirmLabel="Remove insurance"
        confirmDisabled={remove.isPending}
        message="Are you sure you want to remove this insurance? The practice will no longer bill it."
      />

      {snackbar}
    </>
  );
}
