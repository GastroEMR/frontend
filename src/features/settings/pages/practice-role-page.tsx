import { useMemo, useState } from 'react';
import { Box, IconButton, LinearProgress, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConfirmationPopUp,
  CustomButton,
  CustomSearchFilter,
  SectionPlaceholder,
} from '../../../components/common';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { formatDate } from '../../../lib/formatters';
import { palette } from '../../../theme/palette';
import RoleModuleRail from '../components/practice-components/role-module-rail';
import RolePageSkeleton from '../components/practice-components/role-page-skeleton';
import RolePermissionSection from '../components/practice-components/role-permission-section';
import SettingsToneChip from '../components/settings-tone-chip';
import { groupIntoModules, usePermissionCatalog } from '../hooks/practice-hooks/practice-use-permission-catalog';
import { catalogForType, useRole, useRolePermissionDraft } from '../hooks/practice-hooks/practice-use-roles';
import type { PermissionModule, PracticeRole } from '../types';
import type { PermissionDefinition } from '../../../sdk/schemas';
import PermissionGate from '../../auth/components/permission-gate';
import { getSession } from '../../auth/auth-storage';

/** A placeholder filling the page, for the two states that are not the editor. */
function RolePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: { xs: 1, sm: 2 }, height: '100%' }}>
      <SectionPlaceholder title={title} description={description} />
    </Box>
  );
}

/**
 * Fetches the role and its catalog, and mounts the editor once both are here.
 *
 * The split is what keeps the editor's draft correct: `useRolePermissionDraft`
 * seeds its `Set` in a `useState` initialiser, which runs once, so an editor
 * mounted against a null role would stay empty forever. Mounted only with a
 * loaded role and keyed on its id, React gives it the right initial state on
 * every role — no effect syncing state that a remount can just get right.
 *
 * Keyed on the id and *not* on `updatedAt`: a save would otherwise remount the
 * editor and throw away the open module, the search and the collapsed sections,
 * which is a poor reward for saving.
 */
export default function PracticeRolePage() {
  const { roleId } = useParams<{ roleId: string }>();

  const { role, isPending: isRolePending, notFound } = useRole(roleId);
  const {
    catalog,
    modules,
    total: totalPermissions,
    isPending: isCatalogPending,
  } = usePermissionCatalog();

  /*
   * Before the not-found branch, not after: a pending fetch is not a missing
   * role, and telling somebody their role does not exist while it is still
   * arriving is the one new failure mode this screen gained by going async.
   */
  if (isRolePending || isCatalogPending) {
    return <RolePageSkeleton />;
  }

  /*
   * A hand-typed or stale role id is a real way to arrive here. Saying so beats
   * rendering an editor bound to nothing, whose Save would write into the void.
   */
  if (!role || notFound) {
    return (
      <RolePlaceholder
        title="Role not found"
        description="This role is not in the list. Go back and pick one from there."
      />
    );
  }

  // A clinical role is not offered the codes it can never hold (KAN-1846).
  const roleCatalog = catalogForType(role.type, catalog);

  return (
    <RoleEditor
      key={role.id}
      role={role}
      catalog={roleCatalog}
      modules={roleCatalog === catalog ? modules : groupIntoModules(roleCatalog)}
      totalPermissions={roleCatalog === catalog ? totalPermissions : roleCatalog.length}
    />
  );
}

interface RoleEditorProps {
  role: PracticeRole;
  catalog: PermissionDefinition[];
  modules: PermissionModule[];
  totalPermissions: number;
}

const SUPER_ADMIN_READ_ONLY = "Super Admin always has every permission and can't be edited.";

/**
 * The per-action permission editor for one role.
 *
 * Three panes: a module rail on the left, that module's sections in the middle,
 * and the role's running total on the right. The rail exists because 203
 * toggles on one scroll is not a screen anybody can hold in their head — the
 * counts on it are how you find the module that is half-configured.
 */
function RoleEditor({ role, catalog, modules, totalPermissions }: RoleEditorProps) {
  const navigate = useNavigate();

  // The catalog is loaded before this component mounts, so there is a first
  // module to open on.
  const [activeModule, setActiveModule] = useState(modules[0]?.id ?? '');
  const [search, setSearch] = useState('');
  /** Section names that are collapsed. Absence means open — the useful default. */
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [isLeaveOpen, setIsLeaveOpen] = useState(false);
  const [isClearOpen, setIsClearOpen] = useState(false);
  const { showSuccess, showError, snackbar } = useSnackbar();

  const {
    grantedCount,
    changedCodes,
    isDirty,
    savedAt,
    isSaving,
    isGranted,
    toggleCode,
    setCodes,
    clearAll,
    discard,
    save,
    countGranted,
  } = useRolePermissionDraft(role, catalog);

  // The Super Admin holds every code by definition and the API refuses any
  // write to it: shown for reference, with nothing on it that moves.
  const readOnly = role.isProtected;

  const needle = search.trim().toLowerCase();

  /**
   * Codes the search matched, or `null` when nothing is being searched.
   *
   * A set rather than a filter applied per section, so the rail's "this module
   * has matches" test is a lookup rather than a scan of the whole catalog per
   * module.
   */
  const matchedCodes = useMemo(() => {
    if (!needle) return null;

    return new Set(
      catalog.filter((permission) =>
        [permission.name, permission.description, permission.code].some((field) =>
          field.toLowerCase().includes(needle),
        ),
      ).map((permission) => permission.code),
    );
  }, [needle, catalog]);

  const module = modules.find((entry) => entry.id === activeModule) ?? modules[0];

  /** Sections with their full list and the subset the search left showing. */
  const sections = (module?.sections ?? [])
    .map((section) => ({
      ...section,
      visible: matchedCodes
        ? section.permissions.filter((permission) => matchedCodes.has(permission.code))
        : section.permissions,
    }))
    // A section with no matches is dropped rather than shown empty — an empty
    // card during a search reads as a section with nothing in it.
    .filter((section) => section.visible.length > 0);

  const leave = () => navigate('/settings/practice/roles');

  const requestLeave = () => {
    if (isDirty) {
      setIsLeaveOpen(true);
      return;
    }
    leave();
  };

  /**
   * Saves, then toasts what actually happened rather than what was clicked.
   * Editing your own role changes your access, and the app shell already says
   * "Your access has been updated." for that — one toast, not two.
   */
  const handleSave = () => {
    const isOwnRole = getSession()?.access_role_name.toLowerCase() === role.name.toLowerCase();
    save()
      .then(() => {
        if (!isOwnRole) showSuccess('Permissions updated');
      })
      .catch((error: Error) => showError(error.message));
  };

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 2 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1.5,
          mb: 1.5,
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
          <IconButton
            aria-label="Back to roles"
            onClick={requestLeave}
            sx={{ color: palette.text.primary, p: 0.75, flexShrink: 0 }}
          >
            <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
          </IconButton>
          <Typography
            component="h1"
            sx={{ fontSize: { xs: 18, sm: 22 }, fontWeight: 600, color: palette.text.primary }}
          >
            Roles &amp; Permissions
          </Typography>
          <SettingsToneChip label={role.name} tone="brand" />
          {role.isProtected && <SettingsToneChip label="Protected" tone="neutral" outlined />}
        </Box>

        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
            ml: { md: 'auto' },
          }}
        >
          <CustomSearchFilter
            textData={{ placeholder: 'Search permissions', btnTitle: 'Search' }}
            onSearch={setSearch}
            hasStartSearchIcon
            width={{ xs: '100%', sm: '260px' }}
          />
          <CustomButton variant="text" size="sm" onClick={() => setCollapsed(new Set())}>
            Expand all
          </CustomButton>
          <CustomButton
            variant="text"
            size="sm"
            onClick={() =>
              setCollapsed(new Set((module?.sections ?? []).map((section) => section.name)))
            }
          >
            Collapse all
          </CustomButton>
          {/* Confirmed, because it empties every module rather than the one on
              screen — the destructive reading of a button labelled "Clear all". */}
          {!readOnly && (
            <CustomButton variant="text" size="sm" onClick={() => setIsClearOpen(true)}>
              Clear all
            </CustomButton>
          )}
        </Box>
      </Box>

      {readOnly && (
        <Typography
          role="note"
          sx={{
            mb: 1.5,
            px: 2,
            py: 1,
            flexShrink: 0,
            fontSize: 13,
            borderRadius: '8px',
            color: palette.informative['70'],
            backgroundColor: palette.informative['05'],
          }}
        >
          {SUPER_ADMIN_READ_ONLY}
        </Typography>
      )}

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            md: '240px minmax(0, 1fr)',
            lg: '240px minmax(0, 1fr) 280px',
          },
          gap: 2,
        }}
      >
        {/* LEFT — the module rail */}
        <RoleModuleRail
          modules={modules}
          activeModule={module?.id ?? ''}
          onSelect={setActiveModule}
          grantedFor={(entry) =>
            entry.sections.reduce((total, section) => total + countGranted(section.permissions), 0)
          }
          hasMatches={(entry) =>
            !matchedCodes ||
            entry.sections.some((section) =>
              section.permissions.some((permission) => matchedCodes.has(permission.code)),
            )
          }
        />

        {/* MIDDLE — the selected module's sections */}
        <Box sx={{ minHeight: 0, overflowY: 'auto', pr: 0.5 }}>
          <Box
            sx={{
              px: 2,
              py: 1.5,
              mb: 1.5,
              borderRadius: '10px',
              border: `1px solid ${palette.neutral['10']}`,
              backgroundColor: palette.background.default,
            }}
          >
            <Typography sx={{ fontSize: 16, fontWeight: 600, color: palette.text.primary }}>
              {module?.label}
            </Typography>
          </Box>

          {sections.length === 0 ? (
            <Typography
              sx={{ py: 4, textAlign: 'center', fontSize: 14, color: palette.text.secondary }}
            >
              No permissions in {module?.label} match “{search}”.
            </Typography>
          ) : (
            sections.map((section) => (
              <RolePermissionSection
                key={section.name}
                name={section.name}
                // The FULL list drives the switch and the pill; `visible` only
                // decides which rows are drawn.
                permissions={section.permissions}
                visible={section.visible}
                grantedCount={countGranted(section.permissions)}
                /* Forced open while searching: a matching row inside a
                   collapsed section is a result the user cannot see, which
                   reads as the search having missed it. */
                isExpanded={Boolean(needle) || !collapsed.has(section.name)}
                onToggleExpanded={() =>
                  setCollapsed((current) => {
                    const next = new Set(current);
                    if (next.has(section.name)) next.delete(section.name);
                    else next.add(section.name);
                    return next;
                  })
                }
                isGranted={isGranted}
                onToggleCode={toggleCode}
                readOnly={readOnly}
                onSetSection={(granted) =>
                  setCodes(
                    section.permissions.map((permission) => permission.code),
                    granted,
                  )
                }
              />
            ))
          )}
        </Box>

        {/* RIGHT — the running total and the save controls */}
        <Box
          sx={{
            display: { xs: 'none', lg: 'flex' },
            flexDirection: 'column',
            minHeight: 0,
            /*
             * One panel down the full height of the column, rather than two
             * cards floating in grey with the buttons stranded at the bottom.
             * The pane is a single surface — a summary, a timestamp and the
             * actions that follow from them — so it reads as one.
             */
            borderRadius: '10px',
            border: `1px solid ${palette.neutral['10']}`,
            backgroundColor: palette.background.default,
            boxShadow: '0 1px 3px rgba(16, 24, 40, 0.08)',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ p: 2 }}>
            <Typography sx={{ mb: 1, fontSize: 13.5, fontWeight: 600, color: palette.text.primary }}>
              Role summary
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
              <Typography
                sx={{
                  fontSize: 22,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: palette.text.primary,
                }}
              >
                {grantedCount}
              </Typography>
              <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
                / {totalPermissions} permissions
              </Typography>
            </Box>

            {/*
              The one progress bar on the page. It earns its place here and
              nowhere else: this is the single number that is genuinely a
              proportion, where a rail count is an inventory.
            */}
            <LinearProgress
              variant="determinate"
              value={(grantedCount / totalPermissions) * 100}
              aria-label={`${grantedCount} of ${totalPermissions} permissions granted`}
              sx={{
                mt: 1.5,
                height: 6,
                borderRadius: '999px',
                backgroundColor: palette.neutral['10'],
                '& .MuiLinearProgress-bar': {
                  borderRadius: '999px',
                  backgroundColor: palette.primary.main,
                },
              }}
            />
          </Box>

          <Box sx={{ px: 2, py: 1.5, borderTop: `1px solid ${palette.divider}` }}>
            <Typography sx={{ fontSize: 13, color: palette.text.secondary }}>
              Last updated{' '}
              <Box
                component="span"
                sx={{
                  fontWeight: 600,
                  color: palette.text.primary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatDate(savedAt)}
              </Box>
            </Typography>
          </Box>

          {/* Holds the actions down at the foot of the panel. The white surface
              still runs the whole height, so the gap reads as part of the card
              rather than as the card stopping early. */}
          <Box sx={{ flex: 1, minHeight: 0 }} />

          {/*
            Pinned to the bottom of the pane, matching every other form in
            settings — the primary action is always in the same place, whichever
            screen you are on.
          */}
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              p: 2,
              flexShrink: 0,
              borderTop: `1px solid ${palette.divider}`,
            }}
          >
            {readOnly && (
              <Typography sx={{ fontSize: 12.5, color: palette.text.secondary }}>
                {SUPER_ADMIN_READ_ONLY}
              </Typography>
            )}
            {/* Only while dirty, and counted: "12 changes" is what makes Save a
                decision rather than a reflex. */}
            {isDirty && (
              <Typography sx={{ fontSize: 12, fontWeight: 500, color: palette.warning['70'] }}>
                • {Object.keys(changedCodes).length} unsaved{' '}
                {Object.keys(changedCodes).length === 1 ? 'change' : 'changes'}
              </Typography>
            )}
            {!readOnly && (
              <>
                <PermissionGate permission="users.edit_role_permissions">
                  <CustomButton fullWidth disabled={!isDirty || isSaving} onClick={handleSave}>
                    Save Changes
                  </CustomButton>
                </PermissionGate>
                <CustomButton
                  fullWidth
                  variant="outline"
                  disabled={!isDirty || isSaving}
                  onClick={discard}
                >
                  Discard
                </CustomButton>
              </>
            )}
          </Box>
        </Box>
      </Box>

      {/* Below `lg` the summary column is gone, so the actions come back as a
          bar rather than disappearing with it. */}
      {isDirty && (
        <Box
          sx={{
            display: { xs: 'flex', lg: 'none' },
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            mt: 1.5,
            px: 2,
            py: 1.25,
            flexShrink: 0,
            borderRadius: '8px',
            backgroundColor: palette.primary['00'],
            border: `1px solid ${palette.primary['20']}`,
          }}
        >
          <Typography sx={{ fontSize: 13, fontWeight: 600, color: palette.primary['90'] }}>
            {grantedCount} / {totalPermissions} · {Object.keys(changedCodes).length} unsaved
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <CustomButton variant="outline" size="sm" disabled={isSaving} onClick={discard}>
              Discard
            </CustomButton>
            <PermissionGate permission="users.edit_role_permissions">
              <CustomButton size="sm" disabled={isSaving} onClick={handleSave}>
                Save Changes
              </CustomButton>
            </PermissionGate>
          </Box>
        </Box>
      )}

      <ConfirmationPopUp
        open={isLeaveOpen}
        onClose={() => setIsLeaveOpen(false)}
        onConfirm={() => {
          setIsLeaveOpen(false);
          leave();
        }}
        confirmLabel="Leave"
        title="Leave Without Saving?"
        message={`Are you sure you want to leave this page without saving? ${Object.keys(changedCodes).length} permission ${
          Object.keys(changedCodes).length === 1 ? 'change' : 'changes'
        } would be lost.`}
      />

      <ConfirmationPopUp
        open={isClearOpen}
        onClose={() => setIsClearOpen(false)}
        onConfirm={() => {
          clearAll();
          setIsClearOpen(false);
        }}
        confirmLabel="Clear all"
        destructive
        // Named in full because the button is in the header, a long way from the
        // modules it empties.
        title="Clear All Permissions?"
        message="Are you sure you want to clear all permissions for this role, across every module? Nothing is saved until you press Save Changes."
      />

      {snackbar}
    </Box>
  );
}
