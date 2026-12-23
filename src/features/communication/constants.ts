/** Placeholder quick-filter chips shown above the thread list (Figma). */
export const MESSAGE_FILTERS = ['All', 'Filter 1', 'Filter 2', 'Filter 3', 'Filter 4', 'Filter 5'];

/** Quick-filter chips above the Email contact list (Figma shows four). */
export const EMAIL_FILTERS = ['All', 'Filter 1', 'Filter 2', 'Filter 3', 'Filter 4'];

/** Max length of a composed SMS message (Figma shows "0/160 characters"). */
export const COMPOSE_MAX_LENGTH = 160;

/**
 * Hide scrollbars for every scrollable descendant while keeping scroll working.
 * Spread onto a page root so the whole page's scroll areas are chromeless.
 */
export const HIDDEN_SCROLLBARS = {
  '& *::-webkit-scrollbar': { display: 'none' },
  '& *': { scrollbarWidth: 'none' },
} as const;
