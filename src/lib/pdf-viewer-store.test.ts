import { afterEach, describe, expect, it, vi } from 'vitest';
import { closePdfViewer, getOpenPdf, openPdfViewer } from './pdf-viewer-store';

describe('pdf viewer store', () => {
  afterEach(closePdfViewer);

  it('holds the open PDF until it is closed, and the newest one wins', () => {
    expect(getOpenPdf()).toBeNull();
    const first = new Blob(['a']);
    const second = new Blob(['b']);
    openPdfViewer(first, 'Invoice INV-000001');
    expect(getOpenPdf()).toMatchObject({ blob: first, title: 'Invoice INV-000001' });
    openPdfViewer(second, 'Receipt REC-2026-000001');
    expect(getOpenPdf()?.title).toBe('Receipt REC-2026-000001');
    closePdfViewer();
    expect(getOpenPdf()).toBeNull();
  });

  it('is a stable snapshot between changes, so React does not re-render for nothing', () => {
    openPdfViewer(new Blob(['a']), 'One');
    const spy = vi.fn(getOpenPdf);
    expect(spy()).toBe(spy());
  });
});
