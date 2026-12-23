import { Suspense, useState } from 'react';
import { Box } from '@mui/material';
import { Outlet, useLocation } from 'react-router-dom';
import { CustomButton, MaterialSymbol } from '../../../../components/common';
import AddInsuranceDialog from '../components/add-insurance-dialog';
import ChangePasswordDialog from '../components/change-password-dialog';
import EditProfileDialog from '../components/edit-profile-dialog';
import ProfileTabs from '../components/profile-tabs';
import { CardTableSkeleton, InsuranceSkeleton, ProfileDetailsSkeleton } from '../components/profile-skeletons';
import { useEditCard, usePatientProfile, useStripeCard } from '../hooks/use-patient-profile';
import { EditCardDialog, StripeCardDialog } from '../../../patients';
import { fieldErrorsFrom } from '../../../../lib/api-error';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import type { ProfileOutletContext } from '../profile-outlet-context';
import type { PatientMeInsurance, PortalPaymentCard } from '../../../../sdk/schemas';

/**
 * PROFILE — the record, and the things you can do to it.
 *
 * A layout route: the tab bar mounts once and the three tabs render into the
 * `<Outlet />`, so switching tabs does not rebuild the bar or refetch what the
 * other tabs already have.
 *
 * ONE ROW. The tab strip at the left, the screen's buttons hard right. This is
 * deliberately not two rows — a strip, then a right-aligned action bar under
 * it — which cost a band of height on every tab for no information.
 *
 * PASSWORD IS A BUTTON, NOT A TAB. It was a tab in an earlier cut, over a panel
 * whose entire content was a row of asterisks and the button in the corner. A
 * tab whose only content is the button that leaves it is a detour, so the
 * button sits in this bar beside Edit Profile.
 *
 * EVERY TAB'S ACTIONS LIVE IN THIS ROW, and the page owns them rather than the
 * tabs: the row is the page's, so a tab that rendered its own button would put
 * it in a second place at a second height. The set changes with the tab —
 * "Edit Profile" above a table of saved cards would be a lie about what it
 * edits — but the position never does.
 */
export default function PatientProfilePage() {
  const { pathname } = useLocation();
  const tab = pathname.split('/')[3] ?? 'details';
  const [drawer, setDrawer] = useState<'password' | 'edit' | 'insurance' | 'card' | 'new-card' | null>(null);
  /*
   * The policy the insurance drawer is editing, or null when adding one.
   *
   * Held beside `drawer` rather than folded into it because the drawer reads
   * its `defaultValues` once on mount: setting both in the same click means
   * the form is built from a policy that is already there, not from `null`
   * followed by a re-render the form would ignore.
   */
  const [editingPolicy, setEditingPolicy] = useState<PatientMeInsurance | null>(null);
  const [editingCard, setEditingCard] = useState<PortalPaymentCard | null>(null);
  // The same query the Details tab renders — TanStack dedupes it, so opening
  // the edit form costs no extra request and cannot show staler values than
  // the screen behind it.
  const { profile } = usePatientProfile();
  const stripeCard = useStripeCard();
  // Owned here, not by the drawers: Edit Profile closes on success, and a
  // toast inside it would unmount with it.
  const { showSuccess, showError, snackbar } = useSnackbar();
  const editCard = useEditCard(
    () => { setDrawer(null); showSuccess('Card updated successfully.'); },
    // A field's rejection goes under its box (the dialog puts it there); only a sentence with no field is toasted.
    (message, error) => { if (!Object.keys(fieldErrorsFrom(error)).length) showError(message); },
  );

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {/* The page's heading is the sidebar row and the lit tab; a third copy of
          the word "Profile" on this line would be the widest thing on it
          saying the least. It stays for screen readers only. */}
      <Box component="h1" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', m: 0 }}>
        Profile
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap',
        }}
      >
        <ProfileTabs />

        {/* `ml: auto` keeps the buttons on the right when they wrap under the tabs on a phone. */}
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', ml: 'auto' }}>
          {tab === 'insurance' && (
            <CustomButton
              icon={<MaterialSymbol name="add" size={16} />}
              onClick={() => {
                setEditingPolicy(null);
                setDrawer('insurance');
              }}
            >
              Add Insurance
            </CustomButton>
          )}

          {tab === 'cards' && (
            <CustomButton
              icon={<MaterialSymbol name="add" size={16} />}
              onClick={() => setDrawer('new-card')}
            >
              Add Card
            </CustomButton>
          )}

          {tab === 'details' && (
            <>
            {/* Neither is solid: nothing on this screen is a primary action,
                and a filled button would claim one of them is. */}
              <CustomButton
                variant="outline"
                icon={<MaterialSymbol name="lock" size={16} />}
                onClick={() => setDrawer('password')}
              >
                Change Password
              </CustomButton>
              <CustomButton
                variant="outline"
                icon={<MaterialSymbol name="edit" size={16} />}
                onClick={() => setDrawer('edit')}
                // Nothing to edit until the record is here, and a form opened
                // on `undefined` would render blank and save blanks over it.
                disabled={!profile}
              >
                Edit Profile
              </CustomButton>
            </>
          )}
        </Box>
      </Box>

      {/* Each tab is its own lazy chunk: without this boundary the first visit to a tab
          suspends up to the layout's and the whole page — tab bar included — goes. */}
      <Suspense
        fallback={tab === 'insurance' ? <InsuranceSkeleton /> : tab === 'cards' ? <CardTableSkeleton /> : <ProfileDetailsSkeleton />}
      >
        <Outlet
          context={
            {
              onEditProfile: () => setDrawer('edit'),
              onEditPolicy: (policy) => {
                setEditingPolicy(policy);
                setDrawer('insurance');
              },
              onEditCard: (card) => {
                setEditingCard(card);
                setDrawer('card');
              },
            } satisfies ProfileOutletContext
          }
        />
      </Suspense>

      <ChangePasswordDialog
        open={drawer === 'password'}
        onClose={() => setDrawer(null)}
        onError={showError}
      />

      {/* A new card is saved into Stripe so Collect Payment can charge it (as on the desk's chart);
          an edit never touches the number — the same Edit Card dialog as the chart. */}
      {drawer === 'new-card' && (
        <StripeCardDialog
          startSetup={stripeCard.startSetup}
          save={stripeCard.save}
          onCancel={() => setDrawer(null)}
          onSaved={() => { setDrawer(null); showSuccess('Card added successfully.'); }}
        />
      )}

      {drawer === 'card' && editingCard && (
        <EditCardDialog
          key={editingCard.uuid}
          card={{
            maskedNumber: `${editingCard.brand} •••• •••• •••• ${editingCard.last_four}`,
            cardholderName: editingCard.cardholder_name ?? '',
            expiry: `${String(editingCard.expiry_month).padStart(2, '0')}/${String(editingCard.expiry_year).slice(-2)}`,
            isDefault: editingCard.is_default,
          }}
          onCancel={() => setDrawer(null)}
          onSave={(data) => editCard.mutateAsync({ cardUuid: editingCard.uuid, data })}
        />
      )}

      {/* Keyed on the policy so switching from one card's Edit to another's
          rebuilds the form — RHF snapshots `defaultValues` at mount, so a
          reused instance would show the first policy's values. */}
      {drawer === 'insurance' && (
        <AddInsuranceDialog
          key={editingPolicy?.uuid ?? 'new'}
          open
          onClose={() => setDrawer(null)}
          policy={editingPolicy ?? undefined}
          onSaved={() => showSuccess(editingPolicy ? 'Insurance updated successfully.' : 'Insurance added successfully.')}
          onError={showError}
        />
      )}

      {/* Mounted only when open AND loaded, so the form's `defaultValues` are
          read from a record that exists — RHF snapshots them once, so a drawer
          opened on `undefined` would stay blank even after the data landed. */}
      {drawer === 'edit' && profile && (
        <EditProfileDialog
          open
          onClose={() => setDrawer(null)}
          profile={profile}
          onSaved={() => showSuccess('Profile updated successfully.')}
          onError={showError}
        />
      )}

      {snackbar}
    </Box>
  );
}
