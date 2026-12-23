/** Longest `@…` run still read as a macro search — past it the `@` is just text. */
const MAX_QUERY = 40;

/**
 * The `@search` the caret is in, or null. The `@` must start the text or follow
 * whitespace (so an email address never opens the list), and the search runs
 * to the caret on one line — spaces allowed, since macro names have them.
 */
export function macroQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const start = before.lastIndexOf('@');
  if (start < 0 || (start > 0 && !/\s/.test(before[start - 1]))) return null;
  const query = before.slice(start + 1);
  if (query.length > MAX_QUERY || query.includes('\n')) return null;
  return { start, query };
}

/** `text` with the `@search` from `start` to `caret` replaced by `body`, and where the caret lands. */
export function insertMacro(text: string, start: number, caret: number, body: string) {
  return { text: text.slice(0, start) + body + text.slice(caret), caret: start + body.length };
}

/** `name` split around its first case-insensitive match of `search`, for bolding the match. */
export function matchParts(name: string, search: string): { text: string; match: boolean }[] {
  const at = search ? name.toLowerCase().indexOf(search.toLowerCase()) : -1;
  if (at < 0) return [{ text: name, match: false }];
  const end = at + search.length;
  return [
    { text: name.slice(0, at), match: false },
    { text: name.slice(at, end), match: true },
    { text: name.slice(end), match: false },
  ].filter((part) => part.text);
}
