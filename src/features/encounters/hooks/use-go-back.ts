import { useLocation, useNavigate } from 'react-router-dom';

/**
 * The encounter pages' Back: to where the page was opened from — the `from` a caller passed, else the
 * previous in-app page (scheduler tab, chart, wait list, complications, tasks…) — and `fallback` only
 * when there is none, e.g. the link was opened in a fresh tab.
 */
export function useGoBack(fallback: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  // 'default' is the key of the first entry this app loaded: nothing of ours behind it.
  return () => {
    if (from) navigate(from);
    else if (location.key !== 'default') navigate(-1);
    else navigate(fallback);
  };
}
