import { Fragment, useState } from 'react';
import { Box } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { ConfirmationPopUp, CustomButton, Paginator, PillTabs } from '../../../../components/common';
import { useSnackbar } from '../../../../hooks/use-snackbar';
import { describeApiError } from '../../../../lib/api-error';
import { PROFILE_TABS, type ProfileTab } from '../../constants/patient-chart-constants';
import { useChartPage } from '../../hooks/use-chart-page';
import { usePatientChart } from '../../hooks/use-patient-chart';
import { usePatientInsurances } from '../../hooks/use-patient-insurances';
import { usePatientPaymentCards } from '../../hooks/use-patient-payment-cards';
import { isTogglableStatus, usePatientStatusToggle } from '../../hooks/use-patient-status';
import type { ApiPolicy, ChartInsurance, ChartPatient, PatientDetailRelations, PatientStatus, PaymentCardRow } from '../../types';
import StripeCardDialog from './stripe-card-dialog';
import EditCardDialog, { type EditCardBody } from './edit-card-dialog';
import { ModuleFrame } from './chart-primitives';
import { wholeRowSx } from './patient-chart-styles';
import EditPatientDrawer from './edit-patient-drawer';
import InsuranceFormDrawer from './insurance-form-drawer';
import ProfileCardsTab from './profile-cards-tab';
import ProfileInfoTab from './profile-info-tab';
import ProfileInsuranceTab from './profile-insurance-tab';
import PermissionGate from '../../../auth/components/permission-gate';

/** The confirmation for each status the chart can be moved to. */
const STATUS_CONFIRM: Record<PatientStatus, { title: string; confirm: string; message: string }> = {
  Active: {
    title: 'Activate Patient Record?',
    confirm: 'Activate',
    message: 'Are you sure you want to activate this patient record? They will be able to sign in to the portal again.',
  },
  Inactive: {
    title: 'Deactivate Patient Record?',
    confirm: 'Deactivate',
    message: 'Are you sure you want to deactivate this patient record? Every chart action is disabled and they can no longer sign in to the portal.',
  },
  Archived: {
    title: 'Archive Patient Record?',
    confirm: 'Archive',
    message: 'Are you sure you want to archive this patient record? Every chart action is disabled and they can no longer sign in to the portal. You can restore it later.',
  },
};

const HEAD_ACTION: Record<ProfileTab, { label: string; Icon: typeof AddIcon }> = {
  info: { label: 'Edit Info', Icon: EditOutlinedIcon },
  insurance: { label: 'Add Insurance', Icon: AddIcon },
  cards: { label: 'Add Card', Icon: AddIcon },
};

/**
 * Profile: the registration record across three tabs, each with its own
 * drawer or dialog. Only an Active chart may be edited; the one control that
 * stays live on a locked chart is the button that unlocks it.
 */
export default function ProfileModule({ patient }: { patient: ChartPatient }) {
  const [tab, setTab] = useState<ProfileTab>('info');
  const changeTab = setTab;
  /** `'new'` for Add Card, a row for Edit. */
  const [cardForm, setCardForm] = useState<PaymentCardRow | 'new' | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  /** `'new'` for Add Insurance, a policy for Edit. */
  const [policyForm, setPolicyForm] = useState<ApiPolicy | 'new' | null>(null);
  /** The status the confirmation will move the chart to. */
  const [confirmStatus, setConfirmStatus] = useState<PatientStatus | null>(null);
  const { showSuccess, showError, snackbar } = useSnackbar();
  const { label, Icon } = HEAD_ACTION[tab];
  // Same query key as the page's request, so this is the same cached record.
  const { detail } = usePatientChart(patient.uuid);
  const rawPolicies = (detail as unknown as PatientDetailRelations | null)?.insurances ?? [];
  const insurances = usePatientInsurances(patient.uuid);
  const statusToggle = usePatientStatusToggle();
  // Same query key as the tab's list, so this is the same cached request.
  const paging = useChartPage();
  const { cards, count, isLoading: cardsLoading, update, remove, isSaving, startStripeCard, saveStripeCard } = usePatientPaymentCards(patient.uuid, paging.params);

  const openHeadAction = () => {
    if (tab === 'cards') setCardForm('new');
    else if (tab === 'insurance') setPolicyForm('new');
    else setEditOpen(true);
  };

  const savePolicy = (body: Parameters<typeof insurances.create>[0]) =>
    (policyForm && policyForm !== 'new'
      ? insurances.update(policyForm.uuid, body)
      : insurances.create(body)
    ).then(() => {
      showSuccess(policyForm === 'new' ? 'Insurance added successfully.' : 'Insurance updated successfully.');
      setPolicyForm(null);
    });

  const editPolicy = (row: ChartInsurance) =>
    setPolicyForm(rawPolicies.find((policy) => policy.uuid === row.uuid) ?? null);

  const setPrimary = (row: ChartInsurance) =>
    insurances.setPrimary(row.uuid)
      .then(() => showSuccess('Insurance marked as primary successfully.'))
      .catch((error) => showError(describeApiError(error, 'Could not change the coverage order.')));

  const cardAction = (request: Promise<unknown>, done: string) =>
    request
      .then(() => showSuccess(done))
      .catch((error) => {
        showError(describeApiError(error, 'Could not update the card.'));
        throw error;
      });

  const setDefaultCard = (row: PaymentCardRow) =>
    cardAction(update(row.uuid, { is_default: true }), 'Default card updated.').catch(() => {});

  const toggleCardStatus = (row: PaymentCardRow) =>
    cardAction(
      update(row.uuid, { status: row.isActive ? 'Inactive' : 'Active' }),
      row.isActive ? 'Card deactivated.' : 'Card activated.',
    ).catch(() => {});

  const deleteCard = (row: PaymentCardRow) => cardAction(remove(row.uuid), 'Card deleted.');

  /** Edit Card: holder, expiry and default only — the number never changes. */
  const saveCard = (row: PaymentCardRow, body: EditCardBody) =>
    update(row.uuid, body)
      .then(() => {
        showSuccess('Card updated.');
        setCardForm(null);
      })
      .catch((error) => {
        showError(describeApiError(error, 'Could not save the card.'));
        throw error; // so the dialog can put field errors on their fields
      });

  return (
    <ModuleFrame
      title="Profile"
      hideTitle
      fillRow
      tabs={<PillTabs value={tab} options={PROFILE_TABS} onChange={changeTab} ariaLabel="Profile tabs" variant="track" />}
      actions={
        <>
          {tab === 'info' && (
            <PermissionGate permission="patients.deactivate_patient">
              {isTogglableStatus(patient.status) ? (
                <>
                  <CustomButton
                    variant="outline-danger"
                    size="sm"
                    disabled={statusToggle.pendingId === patient.uuid}
                    onClick={() => setConfirmStatus('Archived')}
                  >
                    Archive
                  </CustomButton>
                  <CustomButton
                    variant={patient.locked ? 'outline' : 'outline-danger'}
                    size="sm"
                    disabled={statusToggle.pendingId === patient.uuid}
                    onClick={() => setConfirmStatus(patient.locked ? 'Active' : 'Inactive')}
                  >
                    {patient.locked ? 'Activate User' : 'Deactivate User'}
                  </CustomButton>
                </>
              ) : (
                <CustomButton
                  variant="outline"
                  size="sm"
                  disabled={statusToggle.pendingId === patient.uuid}
                  onClick={() => setConfirmStatus('Active')}
                >
                  Restore
                </CustomButton>
              )}
            </PermissionGate>
          )}
          <Box sx={wholeRowSx}>
            <PermissionGate permission="chart.edit_profile">
              <CustomButton size="sm" icon={<Icon sx={{ fontSize: 16 }} />} disabled={patient.locked} onClick={openHeadAction}>
                {label}
              </CustomButton>
            </PermissionGate>
          </Box>
        </>
      }
    >
      {tab === 'info' && <ProfileInfoTab patient={patient} />}
      {tab === 'insurance' && (
        <ProfileInsuranceTab patient={patient} onEdit={editPolicy} onSetPrimary={setPrimary} />
      )}
      {tab === 'cards' && (
        <ProfileCardsTab
          patient={patient}
          cards={cards}
          footer={
            <Paginator
              page={paging.page}
              totalPages={Math.ceil(count / paging.rowsPerPage)}
              totalRecord={count}
              defaultSize={paging.rowsPerPage}
              onPageChange={paging.handlePageChange}
              onRecordsPerPageChange={paging.handleRowsPerPageChange}
            />
          }
          isLoading={cardsLoading}
          isSaving={isSaving}
          onEdit={setCardForm}
          onSetDefault={setDefaultCard}
          onToggleStatus={toggleCardStatus}
          onDelete={deleteCard}
        />
      )}
      {editOpen && detail && (
        <EditPatientDrawer
          detail={detail}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            showSuccess('Profile updated successfully.');
            setEditOpen(false);
          }}
        />
      )}
      {policyForm && detail && (
        <InsuranceFormDrawer
          detail={detail}
          policy={policyForm === 'new' ? undefined : policyForm}
          isSaving={insurances.isSaving}
          onClose={() => setPolicyForm(null)}
          onSave={savePolicy}
        />
      )}
      <ConfirmationPopUp
        open={confirmStatus !== null}
        destructive={confirmStatus !== 'Active'}
        title={STATUS_CONFIRM[confirmStatus ?? 'Active'].title}
        confirmLabel={STATUS_CONFIRM[confirmStatus ?? 'Active'].confirm}
        message={STATUS_CONFIRM[confirmStatus ?? 'Active'].message}
        onClose={() => setConfirmStatus(null)}
        onConfirm={() => {
          if (confirmStatus) statusToggle.setStatus(patient.uuid, confirmStatus);
          setConfirmStatus(null);
        }}
      />
      <Fragment key="status-toast">{statusToggle.snackbar}</Fragment>
      {/* A new card is saved into Stripe so Collect Payment can charge it; an edit never touches the number. */}
      {cardForm === 'new' && (
        <StripeCardDialog
          startSetup={startStripeCard}
          save={saveStripeCard}
          onCancel={() => setCardForm(null)}
          onSaved={() => { showSuccess('Card added and saved with Stripe.'); setCardForm(null); }}
        />
      )}
      {cardForm && cardForm !== 'new' && (
        <EditCardDialog
          // `expiry` is `MM-YYYY` on the row, `MM/YY` in the form.
          card={{ ...cardForm, expiry: `${cardForm.expiry.slice(0, 2)}/${cardForm.expiry.slice(-2)}` }}
          onCancel={() => setCardForm(null)}
          onSave={(body) => saveCard(cardForm, body)}
        />
      )}
      <Fragment key="card-toast">{snackbar}</Fragment>
    </ModuleFrame>
  );
}
