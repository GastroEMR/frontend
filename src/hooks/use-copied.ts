import { useEffect, useRef, useState } from 'react';

/** Clipboard write with a 1.6s "Copied" state, as the design's rail does. */
export function useCopied() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const done = () => {
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };
  // Design's fallback: when the async clipboard is refused (no focus, no permission), copy through a textarea.
  const legacy = (text: string) => {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    Object.assign(field.style, { position: 'fixed', left: '-9999px' });
    document.body.append(field);
    field.select();
    let ok: boolean;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    field.remove();
    return ok;
  };
  /** True once the text is really on the clipboard. */
  const copy = (text: string): Promise<boolean> =>
    (navigator.clipboard?.writeText ? navigator.clipboard.writeText(text).then(() => true, () => legacy(text)) : Promise.resolve(legacy(text)))
      .then((ok) => { if (ok) done(); return ok; });
  return { copied, copy, done };
}
