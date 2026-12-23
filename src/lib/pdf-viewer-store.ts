import { useSyncExternalStore } from 'react';

/** The PDF the in-app reader is showing, if any. One at a time: opening another replaces it. */
export interface OpenPdf {
  /** A new one each time, so the reader starts fresh even when the same document is opened twice. */
  id: number;
  blob: Blob;
  title: string;
}

let current: OpenPdf | null = null;
let opened = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** Shows a PDF in the app's own reader (`<PdfViewerHost />`, mounted once at the app root). */
export function openPdfViewer(blob: Blob, title: string) {
  current = { id: ++opened, blob, title };
  emit();
}

export function closePdfViewer() {
  current = null;
  emit();
}

export const getOpenPdf = () => current;

export const usePdfViewer = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getOpenPdf,
  );
