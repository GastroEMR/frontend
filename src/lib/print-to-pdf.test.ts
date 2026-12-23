import { describe, expect, it, vi } from 'vitest';

vi.mock('jspdf', () => ({ jsPDF: vi.fn() }));
vi.mock('html2canvas', () => ({ default: vi.fn() }));

const { canPrintPdfInline, forcedBreak, keepTogetherBreak } = await import('./print-to-pdf');

describe('keepTogetherBreak (KAN-1854)', () => {
  it('moves a card the break would cut to the next page whole', () => {
    expect(keepTogetherBreak(1000, 0, 1000, [{ top: 900, bottom: 1100 }])).toBe(900);
  });

  it('leaves the break alone when nothing straddles it', () => {
    expect(keepTogetherBreak(1000, 0, 1000, [{ top: 100, bottom: 400 }, { top: 1000, bottom: 1200 }])).toBeNull();
  });

  it('breaks a card taller than a page between its lines, not through a label', () => {
    const card = { top: 200, bottom: 1500 };
    const label = { top: 980, bottom: 1010 };
    expect(keepTogetherBreak(1000, 0, 1000, [card, label])).toBe(980);
  });

  it('keeps moving up while a neighbour in another column is cut too', () => {
    expect(keepTogetherBreak(1000, 0, 1000, [{ top: 950, bottom: 1050 }, { top: 900, bottom: 960 }])).toBe(900);
  });

  it('never moves the break to or above the page it is ending', () => {
    expect(keepTogetherBreak(2000, 1000, 1000, [{ top: 1000, bottom: 2100 }])).toBeNull();
  });
});

describe('forcedBreak', () => {
  it('ends the page at the first forced break it reaches, and at none before the cursor or past the page', () => {
    expect(forcedBreak(1000, 0, [400, 700])).toBe(400);
    expect(forcedBreak(1400, 400, [400, 700])).toBe(700);
    expect(forcedBreak(1000, 0, [1200])).toBeNull();
    expect(forcedBreak(1000, 0, [])).toBeNull();
  });
});

describe('canPrintPdfInline', () => {
  const desktop = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/133', platform: 'Linux x86_64', maxTouchPoints: 0, pdfViewerEnabled: true };

  it('prints from a frame on a desktop browser', () => {
    expect(canPrintPdfInline(desktop)).toBe(true);
  });

  it('does not on a phone, a tablet or an iPad posing as a Mac', () => {
    expect(canPrintPdfInline({ ...desktop, userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile Chrome/133' })).toBe(false);
    expect(canPrintPdfInline({ ...desktop, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0)' })).toBe(false);
    expect(canPrintPdfInline({ ...desktop, userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(false);
  });

  it('does not when the browser reports no PDF viewer', () => {
    expect(canPrintPdfInline({ ...desktop, pdfViewerEnabled: false })).toBe(false);
  });
});

describe('printPdfBlob', () => {
  /** A desktop browser whose PDF frame refuses scripting, as Firefox's own PDF viewer does ("Permission denied"). */
  function firefox(openResult: unknown) {
    const frame = {
      style: {}, src: '', onload: null as null | (() => void), remove: vi.fn(),
      get contentWindow(): Window { throw new Error('Permission denied to access property "addEventListener" on cross-origin object'); },
    };
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', platform: 'Linux x86_64', maxTouchPoints: 0, pdfViewerEnabled: true });
    vi.stubGlobal('document', { title: 'Visit Summary', body: { appendChild: vi.fn() }, createElement: (tag: string) => (tag === 'iframe' ? frame : link) });
    const open = vi.fn(() => openResult);
    vi.stubGlobal('window', { open, setTimeout: vi.fn(), clearTimeout: vi.fn() });
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:pdf', revokeObjectURL: vi.fn() });
    return { frame, link, open };
  }

  it('opens the PDF in a tab when the frame cannot be printed (Firefox)', async () => {
    const { printPdfBlob } = await import('./print-to-pdf');
    const { frame, link, open } = firefox({});
    printPdfBlob(new Blob(['%PDF']), 'Visit Summary');
    frame.onload?.();
    expect(open).toHaveBeenCalledWith('blob:pdf', '_blank');
    expect(link.click).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('saves the PDF when the tab is blocked as a pop-up', async () => {
    const { printPdfBlob } = await import('./print-to-pdf');
    const { frame, link } = firefox(null);
    printPdfBlob(new Blob(['%PDF']), 'Visit Summary');
    frame.onload?.();
    expect(link.click).toHaveBeenCalled();
    expect(link.download).toBe('Visit Summary.pdf');
    vi.unstubAllGlobals();
  });
});
