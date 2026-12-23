import { Box, Typography } from '@mui/material';
import { formatDate, formatDateTime, formatPhone } from '../../../../lib/formatters';
import { palette } from '../../../../theme/palette';
import { AuthedImage, UserAvatar } from '../../../../components/common';
import { usePayerNames } from '../../../../hooks/use-payer-search';
import {
  CREDENTIALING_STATUS_META,
  roleTone,
  USER_STATUS_META,
  USER_TYPE_META,
} from '../../constants/practice-constants/user-constants';
import { useSettingsAvailabilityAppointmentTypesList } from '../../../../sdk/settings-appointment-types';
import {
  getSettingsPracticeUsersAvatarRetrieveUrl,
  getSettingsPracticeUsersSignatureRetrieveUrl,
  useSettingsPracticeUsersList,
} from '../../../../sdk/settings-practice-users';
import { useActiveLocationOptions } from '../../hooks/practice-hooks/practice-use-location-options';
import { addressLines, practiceUserName, type PracticeUser } from '../../types';
import MasterDetailDrawer, { DetailRow, DetailSection } from '../settings-detail-drawer';
import SettingsToneChip from '../settings-tone-chip';

export interface ViewUserDrawerProps {
  /** The row to show. `null` closes the drawer — there is nothing to display. */
  user: PracticeUser | null;
  onClose: () => void;
}

/** One line per entry, or a muted note when the list is empty. */
function ListOrNone({ items, emptyLabel }: { items: string[]; emptyLabel: string }) {
  if (items.length === 0) {
    return (
      <Typography component="span" sx={{ fontSize: 14, color: palette.text.disabled }}>
        {emptyLabel}
      </Typography>
    );
  }

  return (
    <Box>
      {items.map((item) => (
        <Typography key={item} sx={{ fontSize: 14, lineHeight: 1.6 }}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

/** The API's largest page — a practice's appointment types and providers both fit in one. */
const ALL = { page_size: 200 } as const;

/**
 * Read-only detail view for one account.
 *
 * The provider sections appear only on a provider: a staff account has no NPI,
 * no locations and no signature, and showing eight empty rows would suggest
 * somebody had forgotten to fill them in.
 */
export default function ViewUserDrawer({ user, onClose }: ViewUserDrawerProps) {
  const provider = user?.provider;

  /* Locations are stored on the record as ids, so the drawer has to look their
   * names up. Every location, not just the active ones: somebody assigned to a
   * site that has since been switched off still worked there. Falls back to the
   * id, which is the honest answer while the list is still loading. */
  const { byId: locationsById } = useActiveLocationOptions();
  const locationName = (id: string) => locationsById.get(id)?.name ?? id;

  /* Same idea for the other ids on the record, fetched only while a provider
   * is on screen — a staff account has none of them. */
  const lookups = { query: { enabled: Boolean(provider) } };
  // Payers by uuid: the master is thousands of rows, so no one page holds them.
  const payerNames = usePayerNames(provider?.payerEnrolments.map((enrolment) => enrolment.payerId) ?? []);
  const appointmentTypes = useSettingsAvailabilityAppointmentTypesList(ALL, lookups).data?.data.results ?? [];
  const providers = useSettingsPracticeUsersList({ type: 'provider', ...ALL }, lookups).data?.data.results ?? [];
  const payerName = (id: string) => payerNames.get(id) ?? id;
  const appointmentTypeName = (id: string) => appointmentTypes.find((type) => type.uuid === id)?.name ?? id;
  const providerName = (id: string) => providers.find((row) => row.uuid === id)?.full_name ?? id;

  return (
    <MasterDetailDrawer
      open={user !== null}
      title={user?.type === 'provider' ? 'Provider Details' : 'User Details'}
      onClose={onClose}
      width={{ xs: '100vw', sm: '90vw', md: '560px' }}
    >
      {user && (
        <>
          <DetailSection title="Account">
            <DetailRow label="Name">
              {/* The avatar beside the name, matching the list the drawer opens
                  from — the same person should look the same in both. */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <UserAvatar
                  path={user.avatarUrl ? getSettingsPracticeUsersAvatarRetrieveUrl(user.id) : null}
                  version={user.avatarUrl}
                  firstName={user.firstName}
                  lastName={user.lastName}
                  size={28}
                />
                {/* The middle name is collected on the provider form and was
                    not shown anywhere — on a record used to match a person to a
                    claim, the full legal name is the point. */}
                <Box component="span" sx={{ fontWeight: 600, color: palette.primary['80'] }}>
                  {[
                    provider?.prefix,
                    user.firstName,
                    provider?.middleName,
                    user.lastName,
                    provider?.suffix,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                </Box>
              </Box>
            </DetailRow>

            <DetailRow label="Type">
              <SettingsToneChip
                label={USER_TYPE_META[user.type].label}
                tone={USER_TYPE_META[user.type].tone}
              />
            </DetailRow>

            <DetailRow label="Role">
              {user.accessRoleName ? (
                <SettingsToneChip label={user.accessRoleName} tone={roleTone(user.accessRoleName)} />
              ) : (
                '—'
              )}
            </DetailRow>

            <DetailRow label="Status">
              <SettingsToneChip
                label={USER_STATUS_META[user.status].label}
                tone={USER_STATUS_META[user.status].tone}
              />
            </DetailRow>

            {/* Falls back to the email, which is what the account signs in with
                when no separate username was set. */}
            <DetailRow label="Username">{user.username || user.email}</DetailRow>

            <DetailRow label="Last Login">
              {user.lastLoginAt ? (
                formatDateTime(user.lastLoginAt)
              ) : (
                <Typography component="span" sx={{ fontSize: 14, color: palette.text.disabled }}>
                  Never logged in
                </Typography>
              )}
            </DetailRow>

            <DetailRow label="Created By">{user.createdBy}</DetailRow>
          </DetailSection>

          <DetailSection title="Contact">
            <DetailRow label="Email">{user.email}</DetailRow>
            <DetailRow label="Phone">{formatPhone(user.phone)}</DetailRow>

            {provider && (
              <>
                <DetailRow label="Other Emails">
                  <ListOrNone
                    items={provider.emails
                      .filter((row) => row.value)
                      .map((row) => `${row.label}: ${row.value}`)}
                    emptyLabel="None recorded"
                  />
                </DetailRow>
                <DetailRow label="Other Numbers">
                  <ListOrNone
                    items={provider.contactNumbers
                      .filter((row) => row.value)
                      .map((row) => `${row.label}: ${formatPhone(row.value)}`)}
                    emptyLabel="None recorded"
                  />
                </DetailRow>
                <DetailRow label="Addresses">
                  <ListOrNone
                    items={provider.addresses
                      .filter((row) => row.addressLine1)
                      .map((row) => `${row.label}: ${addressLines(row).join(', ')}`)}
                    emptyLabel="None recorded"
                  />
                </DetailRow>
              </>
            )}
          </DetailSection>

          {/* Everything below is provider-only. A staff account genuinely has
              none of it, so the sections are absent rather than empty. */}
          {provider && (
            <>
              <DetailSection title="Professional">
                <DetailRow label="Title">{provider.title}</DetailRow>
                <DetailRow label="Specialty">{provider.specialty}</DetailRow>
                <DetailRow label="Date of Birth">
                  {provider.dateOfBirth ? formatDate(provider.dateOfBirth) : ''}
                </DetailRow>
                <DetailRow label="Gender">{provider.gender}</DetailRow>
                <DetailRow label="Certified">
                  {provider.isCertified ? 'Yes' : 'No'}
                </DetailRow>
                <DetailRow label="Notes">{provider.notes}</DetailRow>

                <DetailRow label="Signature">
                  {user.signatureUrl ? (
                    <AuthedImage
                      path={getSettingsPracticeUsersSignatureRetrieveUrl(user.id)}
                      version={user.signatureUrl}
                      alt={`${practiceUserName(user)} signature`}
                      sx={{
                        maxHeight: 56,
                        maxWidth: '100%',
                        objectFit: 'contain',
                        display: 'block',
                        // On white, because that is the ground it is printed on.
                        backgroundColor: palette.background.default,
                        borderRadius: '4px',
                        border: `1px solid ${palette.neutral['10']}`,
                        p: 0.5,
                      }}
                    />
                  ) : (
                    ''
                  )}
                </DetailRow>
              </DetailSection>

              <DetailSection title="Registrations">
                {/* Monospace: these are read off a payer letter and compared
                    character by character, which proportional type makes
                    harder. */}
                <DetailRow label="NPI">
                  {provider.npi ? (
                    <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                      {provider.npi}
                    </Box>
                  ) : (
                    ''
                  )}
                </DetailRow>
                <DetailRow label="DEA">
                  {provider.dea ? (
                    <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                      {provider.dea}
                    </Box>
                  ) : (
                    ''
                  )}
                </DetailRow>
                <DetailRow label="Other Identifiers">
                  <ListOrNone
                    items={provider.identifications
                      .filter((row) => row.value)
                      .map((row) => `${row.label}: ${row.value}`)}
                    emptyLabel="None recorded"
                  />
                </DetailRow>
              </DetailSection>

              <DetailSection title="Licenses">
                {provider.licenses.length === 0 ? (
                  <DetailRow label="Licenses">
                    <Typography component="span" sx={{ fontSize: 14, color: palette.text.disabled }}>
                      None recorded
                    </Typography>
                  </DetailRow>
                ) : (
                  provider.licenses.map((license) => (
                    <DetailRow key={license.id} label={license.taxonomyNumber || 'Licence'}>
                      <Box>
                        <Typography sx={{ fontSize: 14, fontFamily: 'monospace', lineHeight: 1.6 }}>
                          {license.licenseNumber}
                        </Typography>
                        {/* The period is what decides whether the provider is
                            billable today, so it is stated rather than left to
                            the edit form. */}
                        <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                          {license.startDate
                            ? `${formatDate(license.startDate)} – ${
                                license.endDate ? formatDate(license.endDate) : 'ongoing'
                              }`
                            : 'No dates recorded'}
                        </Typography>
                      </Box>
                    </DetailRow>
                  ))
                )}
              </DetailSection>

              <DetailSection title="Credentialing">
                <DetailRow label="Status">
                  <SettingsToneChip
                    label={CREDENTIALING_STATUS_META[provider.credentialingStatus].label}
                    tone={CREDENTIALING_STATUS_META[provider.credentialingStatus].tone}
                  />
                </DetailRow>

                <DetailRow label="Re-credentialing Due">
                  {provider.recredentialingDueDate ? formatDate(provider.recredentialingDueDate) : ''}
                </DetailRow>

                <DetailRow label="Employment">
                  {provider.employmentStartDate
                    ? `${formatDate(provider.employmentStartDate)} – ${
                        // No leaving date means they are still here, which is
                        // a different fact from "we did not record one".
                        provider.employmentEndDate
                          ? formatDate(provider.employmentEndDate)
                          : 'present'
                      }`
                    : ''}
                </DetailRow>

                <DetailRow label="CAQH ID">
                  {provider.caqhId ? (
                    <Box component="span" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                      {provider.caqhId}
                    </Box>
                  ) : (
                    ''
                  )}
                </DetailRow>

                <DetailRow label="Board Certifications">
                  <ListOrNone items={provider.boardCertifications} emptyLabel="None recorded" />
                </DetailRow>
              </DetailSection>

              <DetailSection title="Supervision & scope">
                <DetailRow label="Supervised By">
                  {provider.supervisingProviderId
                    ? providerName(provider.supervisingProviderId)
                    : ''}
                </DetailRow>

                <DetailRow label="Languages">
                  <ListOrNone items={provider.languages} emptyLabel="None recorded" />
                </DetailRow>

                <DetailRow label="Can Perform">
                  {/* Empty means everything, which is the common case — saying
                      "None" here would read as the opposite of what it means. */}
                  {provider.appointmentTypeIds.length === 0 ? (
                    <Typography component="span" sx={{ fontSize: 14, color: palette.text.secondary }}>
                      Any appointment type
                    </Typography>
                  ) : (
                    <ListOrNone
                      items={provider.appointmentTypeIds.map(appointmentTypeName)}
                      emptyLabel=""
                    />
                  )}
                </DetailRow>
              </DetailSection>

              <DetailSection title="Payer enrolment">
                {provider.payerEnrolments.length === 0 ? (
                  <DetailRow label="Enrolments">
                    <Typography component="span" sx={{ fontSize: 14, color: palette.text.disabled }}>
                      Not enrolled with any payer
                    </Typography>
                  </DetailRow>
                ) : (
                  provider.payerEnrolments.map((enrolment) => (
                    <DetailRow key={enrolment.id} label={payerName(enrolment.payerId)}>
                      <Box>
                        <Typography sx={{ fontSize: 14, fontFamily: 'monospace', lineHeight: 1.6 }}>
                          {enrolment.providerNumber}
                        </Typography>
                        <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
                          {enrolment.effectiveDate
                            ? `${formatDate(enrolment.effectiveDate)} – ${
                                enrolment.terminationDate
                                  ? formatDate(enrolment.terminationDate)
                                  : 'open'
                              }`
                            : 'No dates recorded'}
                        </Typography>
                      </Box>
                    </DetailRow>
                  ))
                )}
              </DetailSection>
            </>
          )}

          {/* On the account, not the provider detail: staff are assigned to
              sites too, so this section shows for both. */}
          <DetailSection title="Locations">
            <DetailRow label="Works At">
              <ListOrNone
                items={(user.locations ?? []).map(locationName)}
                emptyLabel="No locations assigned"
              />
            </DetailRow>
          </DetailSection>
        </>
      )}
    </MasterDetailDrawer>
  );
}
