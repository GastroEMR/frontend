import type { ActionMenuItem } from './ActionMenu';

/** What a kebab shows: the items that can be used now. One that cannot (the role lacks it, the row's state rules it
 *  out, its request is in flight) is left out rather than greyed. */
export function usableItems(items: readonly ActionMenuItem[]): ActionMenuItem[];
export function usableItems<T extends { disabled?: boolean }>(items: readonly T[]): T[];
export function usableItems<T extends { disabled?: boolean }>(items: readonly T[]): T[] {
  return items.filter((item) => !item.disabled);
}
