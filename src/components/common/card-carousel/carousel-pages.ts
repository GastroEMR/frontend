/** How many pages `total` items make at `size` a page; an empty list is still one (blank) page. */
export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / Math.max(1, size)));

/** The page an item sits on. */
export const pageOf = (index: number, size: number) => Math.floor(Math.max(0, index) / Math.max(1, size));

/** A page number kept inside 0..pages-1 (the window can grow, and the pages shrink with it). */
export const clampPage = (page: number, pages: number) => Math.min(Math.max(0, page), Math.max(0, pages - 1));

/** "4–6 of 7": the items the page shows, out of all of them. */
export function rangeLabel(page: number, size: number, total: number) {
  if (!total) return '0 of 0';
  const first = page * size + 1;
  const last = Math.min(total, (page + 1) * size);
  return first === last ? `${first} of ${total}` : `${first}–${last} of ${total}`;
}
