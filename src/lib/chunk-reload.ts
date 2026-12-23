/**
 * A deploy replaces the hashed chunks, so a tab still running the old build
 * fails its next lazy page (`import()` of a file that is gone). Reloading picks
 * up the new build.
 */

const KEY = 'chunk-reload-at';
const RELOAD_GAP_MS = 60_000;

/** The browser's wording for an `import()` / preload of a chunk that could not be fetched. */
const CHUNK_ERROR = /dynamically imported module|importing a module script failed|error loading dynamically imported|unable to preload css|loading (?:css )?chunk \S+ failed/i;

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return CHUNK_ERROR.test(message);
}

/**
 * Reloads the page for the new build and says so — at most once a minute, so a
 * genuinely broken deploy shows its error instead of reload-looping.
 */
export function reloadForNewBuild(): boolean {
  let last = 0;
  try {
    last = Number(sessionStorage.getItem(KEY) ?? 0);
  } catch {
    // Storage blocked: still reload; the gap check simply cannot run.
  }
  if (Date.now() - last < RELOAD_GAP_MS) return false;
  try {
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // As above.
  }
  window.location.reload();
  return true;
}
