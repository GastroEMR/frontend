/** KAN-1852: the chosen chips the hand-edited IV line still names — a whole
 *  word match, so deleting "2 trials" un-highlights only that chip, and "1 trial" never matches "1 trials". */
export const chipsStillInText = (text: string, chosen: string[]) =>
  chosen.filter((chip) => new RegExp(`(^|[^a-z0-9])${chip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'i').test(text));
