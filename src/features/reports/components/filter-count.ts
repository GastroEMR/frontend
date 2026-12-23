/** How many filters in the panel differ from their defaults — what the Filter button's badge shows. */
export function countApplied<T extends object>(applied: T, defaults: T, skip: (keyof T)[] = []): number {
  return (Object.keys(defaults) as (keyof T)[]).filter((key) => !skip.includes(key) && applied[key] !== defaults[key]).length;
}
