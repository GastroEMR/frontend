import type { RoleType } from '../../types';

/** Rows per page on the roles tab, matching the other settings lists. */
export const ROLE_ROWS_PER_PAGE = 10;

/**
 * One page big enough to be the whole list, for the pickers.
 *
 * A practice defines tens of roles, not thousands, so this is every one of
 * them — a select offering only the first fifteen would silently hide the role
 * somebody is meant to hold. `MasterDataPagination` caps `page_size` at 200,
 * so this is the largest the API will answer.
 */
export const ALL_ROLES_PAGE_SIZE = 200;

/** Label per role type, for the list's chip. */
export const ROLE_TYPE_LABELS: Record<RoleType, string> = {
  clinical: 'Clinical',
  staff: 'Staff',
};

export const ROLE_NAME_MAX_LENGTH = 120;

/**
 * Long enough for the sentence the seeded roles carry, which is the length
 * these descriptions are actually written to.
 */
export const ROLE_DESCRIPTION_MAX_LENGTH = 400;

/** The role type select's options. */
export const ROLE_TYPE_OPTIONS = [
  { value: 'clinical', label: 'Clinical' },
  { value: 'staff', label: 'Staff' },
];
