import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Skeleton, Typography } from '@mui/material';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { downloadBlob } from '../../../lib/download';
import { printPdfBlob } from '../../../lib/print-to-pdf';
import CustomButton from '../custom-buttons/custom-buttons';
import MaterialSymbol from '../material-symbol/material-symbol';
import {
  bodySx, canvasSx, pageInputSx, pageShellSx, pagesSx, paneSx, sidebarSx, stateSx, thumbSx, toolbarDividerSx, toolbarGroupSx,
  toolbarSx, toolbarTextSx, viewerSx,
} from './pdf-viewer-styles';
import { clampPage, currentPage, fitScale, stepZoom, type Zoom } from './pdf-viewer-zoom';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const THUMB_WIDTH = 100;
/** Pages this far outside the pane are already drawn, so scrolling never meets a blank one. */
const DRAW_AHEAD = '800px 0px';

interface Loaded {
  doc: PDFDocumentProxy;
  pages: PDFPageProxy[];
}

/** One page drawn on a canvas, only while it is near the pane — a long statement keeps few canvases alive. */
function PageCanvas({ page, scale, rotation, root, sx, onShell }: {
  page: PDFPageProxy; scale: number; rotation: number; root: Element | null; sx?: object;
  /** Hands the page's box to the reader, which scrolls to it. */
  onShell?: (el: HTMLDivElement | null) => void;
}) {
  const [shell, setShell] = useState<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastRender = useRef<RenderTask | null>(null);
  const [near, setNear] = useState(false);
  const size = page.getViewport({ scale, rotation });

  useEffect(() => {
    if (!shell || !root) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { root, rootMargin: DRAW_AHEAD });
    observer.observe(shell);
    return () => observer.disconnect();
  }, [shell, root]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!near || !canvas) return;
    let stale = false;
    let task: RenderTask | undefined;
    // Sharp on a retina screen: the canvas holds device pixels, its CSS size stays the page's.
    const view = page.getViewport({ scale: scale * (window.devicePixelRatio || 1), rotation });
    (async () => {
      // A canvas takes one render at a time: let a cancelled one finish going away first.
      await lastRender.current?.promise.catch(() => undefined);
      if (stale) return;
      canvas.width = Math.floor(view.width);
      canvas.height = Math.floor(view.height);
      task = page.render({ canvas, viewport: view });
      lastRender.current = task;
      await task.promise;
    })().catch(() => undefined); // a render cancelled by a zoom or a scroll rejects; that is fine
    return () => {
      stale = true;
      task?.cancel();
    };
  }, [near, page, scale, rotation]);

  return (
    <Box
      ref={(el: HTMLDivElement | null) => { setShell(el); onShell?.(el); }}
      sx={{ ...pageShellSx, ...sx, width: size.width, height: size.height }}
    >
      {near && <Box component="canvas" ref={canvasRef} sx={canvasSx} style={{ width: '100%', height: '100%' }} />}
    </Box>
  );
}

/**
 * The app's own PDF reader as a panel: the tool bar, thumbnails and pages. `PdfViewerDialog` puts it in a dialog;
 * the documents preview puts it in its frame. Invoices, receipts, statements and remits open here, not in a browser tab.
 * Pages are drawn by PDF.js, so it reads the same on every browser and on a phone (an iframe shows a phone only the
 * first page). Keys: ← → page, Home / End, + − zoom, 0 fit width, R rotate; Ctrl + wheel zooms.
 */
export default function PdfReader({ blob, title, height, thumbnails }: {
  blob: Blob;
  title: string;
  /** A different fixed height (the pages scroll inside it); the dialog's default is most of the screen. */
  height?: string | number | Record<string, string | number>;
  /** Start with the thumbnails panel open or shut; by default open on a wide screen. */
  thumbnails?: boolean;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState<Zoom>('fit');
  const [rotation, setRotation] = useState(0);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(() => thumbnails ?? window.matchMedia('(min-width: 900px)').matches);
  const [pane, setPane] = useState<HTMLDivElement | null>(null);
  const [sidebarEl, setSidebarEl] = useState<HTMLDivElement | null>(null);
  const [paneWidth, setPaneWidth] = useState(0);
  const pageEls = useRef<(HTMLDivElement | null)[]>([]);
  /** Where in the document we were (0..1) when the layout last changed, so a zoom or a rotation keeps the place. */
  const anchor = useRef<number | null>(null);
  const lastWheel = useRef(0);

  useEffect(() => {
    let stale = false;
    let task: PDFDocumentLoadingTask | undefined;
    (async () => {
      try {
        task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
        const opened = await task.promise;
        const pages = await Promise.all(Array.from({ length: opened.numPages }, (_, i) => opened.getPage(i + 1)));
        if (!stale) setLoaded({ doc: opened, pages });
      } catch {
        if (!stale) setFailed(true);
      }
    })();
    return () => {
      stale = true;
      void task?.destroy();
    };
  }, [blob]);

  useEffect(() => {
    if (!pane) return;
    const observer = new ResizeObserver(([entry]) => setPaneWidth(entry.contentRect.width));
    observer.observe(pane);
    return () => observer.disconnect();
  }, [pane]);

  const total = loaded?.doc.numPages ?? 0;
  const firstWidth = loaded ? loaded.pages[0].getViewport({ scale: 1, rotation }).width : 0;
  const scale = zoom === 'fit' ? fitScale(paneWidth, firstWidth, 0) : zoom;

  const keepPlace = useCallback(() => {
    if (pane) anchor.current = pane.scrollTop / Math.max(1, pane.scrollHeight);
  }, [pane]);

  // After a zoom or a rotation re-lays the pages, scroll back to the same place in the document.
  useLayoutEffect(() => {
    if (!pane || anchor.current === null) return;
    pane.scrollTo({ top: anchor.current * pane.scrollHeight, behavior: 'instant' });
    anchor.current = null;
  }, [pane, scale, rotation]);

  const goTo = useCallback((wanted: number, behavior: ScrollBehavior = 'smooth') => {
    const target = clampPage(wanted, total);
    const el = pageEls.current[target - 1];
    if (el && pane) pane.scrollTo({ top: el.offsetTop - 16, behavior });
    setPage(target);
  }, [pane, total]);

  const zoomBy = useCallback((direction: 1 | -1) => {
    keepPlace();
    setZoom(stepZoom(scale, direction));
  }, [keepPlace, scale]);

  const rotate = useCallback(() => {
    keepPlace();
    setRotation((turn) => (turn + 90) % 360);
  }, [keepPlace]);

  const fit = useCallback(() => {
    keepPlace();
    setZoom('fit');
  }, [keepPlace]);

  // The page being read follows the scroll.
  useEffect(() => {
    if (!pane || !loaded) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const atEnd = pane.scrollTop > 0 && pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2;
        setPage(atEnd ? loaded.doc.numPages : currentPage(pageEls.current.map((el) => el?.offsetTop ?? 0), pane.scrollTop, pane.clientHeight));
      });
    };
    pane.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      pane.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [pane, loaded]);

  // Ctrl + wheel (and a trackpad pinch) zooms the document instead of the page around it.
  useEffect(() => {
    if (!pane) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (event.timeStamp - lastWheel.current < 120) return;
      lastWheel.current = event.timeStamp;
      zoomBy(event.deltaY < 0 ? 1 : -1);
    };
    pane.addEventListener('wheel', onWheel, { passive: false });
    return () => pane.removeEventListener('wheel', onWheel);
  }, [pane, zoomBy]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !loaded) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const run = (action: () => void) => { event.preventDefault(); action(); };
      switch (event.key) {
        case 'ArrowRight': case 'PageDown': return run(() => goTo(page + 1));
        case 'ArrowLeft': case 'PageUp': return run(() => goTo(page - 1));
        case 'Home': return run(() => goTo(1));
        case 'End': return run(() => goTo(total));
        case '+': case '=': return run(() => zoomBy(1));
        case '-': return run(() => zoomBy(-1));
        case '0': return run(fit);
        case 'r': case 'R': return run(rotate);
        default:
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [loaded, goTo, page, total, zoomBy, fit, rotate]);

  const commitPage = () => {
    if (draft !== null) goTo(Number(draft));
    setDraft(null);
  };

  return (
    <Box sx={height ? { ...viewerSx, height } : viewerSx}>
      <Box role="toolbar" aria-label="PDF tools" sx={toolbarSx}>
        <CustomButton variant="text" size="sm" aria-label="Thumbnails" aria-pressed={sidebar} tooltip="Pages" disabled={!loaded}
          icon={<MaterialSymbol name="menu" size={20} />} onClick={() => setSidebar((on) => !on)} />
        <Box sx={toolbarDividerSx} />
        <Box sx={toolbarGroupSx}>
          <CustomButton variant="text" size="sm" aria-label="Previous page" tooltip="Previous page (←)" disabled={!loaded || page <= 1}
            icon={<MaterialSymbol name="chevron_left" size={20} />} onClick={() => goTo(page - 1)} />
          <Box
            component="input"
            aria-label="Page number"
            inputMode="numeric"
            disabled={!loaded}
            value={draft ?? String(page)}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => setDraft(event.target.value.replace(/\D/g, ''))}
            onFocus={(event: React.FocusEvent<HTMLInputElement>) => event.target.select()}
            onBlur={commitPage}
            onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
              if (event.key === 'Enter') commitPage();
              if (event.key === 'Escape') { event.stopPropagation(); setDraft(null); }
            }}
            sx={pageInputSx}
          />
          <Typography component="span" sx={toolbarTextSx}>/ {total || '—'}</Typography>
          <CustomButton variant="text" size="sm" aria-label="Next page" tooltip="Next page (→)" disabled={!loaded || page >= total}
            icon={<MaterialSymbol name="chevron_right" size={20} />} onClick={() => goTo(page + 1)} />
        </Box>
        <Box sx={toolbarDividerSx} />
        <Box sx={toolbarGroupSx}>
          <CustomButton variant="text" size="sm" aria-label="Zoom out" tooltip="Zoom out (−)" disabled={!loaded}
            icon={<MaterialSymbol name="remove" size={20} />} onClick={() => zoomBy(-1)} />
          <Typography component="span" sx={toolbarTextSx} aria-live="polite">{loaded ? `${Math.round(scale * 100)}%` : '—'}</Typography>
          <CustomButton variant="text" size="sm" aria-label="Zoom in" tooltip="Zoom in (+)" disabled={!loaded}
            icon={<MaterialSymbol name="add" size={20} />} onClick={() => zoomBy(1)} />
          <CustomButton variant="text" size="sm" aria-pressed={zoom === 'fit'} tooltip="Fit to width (0)" disabled={!loaded} onClick={fit}>Fit</CustomButton>
        </Box>
        <CustomButton variant="text" size="sm" aria-label="Rotate" tooltip="Rotate (R)" disabled={!loaded}
          icon={<MaterialSymbol name="rotate_right" size={20} />} onClick={rotate} />
        <Box sx={{ flex: 1 }} />
        <CustomButton variant="text" size="sm" aria-label="Print" tooltip="Print" icon={<MaterialSymbol name="print" size={20} />} onClick={() => printPdfBlob(blob, title)} />
        <CustomButton variant="text" size="sm" aria-label="Download" tooltip="Download" icon={<MaterialSymbol name="download" size={20} />} onClick={() => downloadBlob(`${title}.pdf`, blob)} />
      </Box>

      <Box sx={bodySx}>
        {sidebar && loaded && (
          <Box ref={setSidebarEl} sx={sidebarSx} aria-label="Page thumbnails">
            {loaded.pages.map((thumb, index) => (
              <Box
                key={index}
                component="button"
                type="button"
                aria-label={`Page ${index + 1}`}
                aria-current={index + 1 === page}
                sx={thumbSx(index + 1 === page)}
                onClick={() => goTo(index + 1)}
              >
                <PageCanvas page={thumb} scale={THUMB_WIDTH / thumb.getViewport({ scale: 1, rotation }).width} rotation={rotation} root={sidebarEl} sx={{ boxShadow: 'none' }} />
                {index + 1}
              </Box>
            ))}
          </Box>
        )}
        <Box ref={setPane} sx={paneSx} tabIndex={0} role="region" aria-label={`${title}, pages`}>
          {failed ? (
            <Box sx={stateSx}>
              <MaterialSymbol name="description" size={32} />
              <Typography>This document could not be shown.</Typography>
              <CustomButton variant="outline" icon={<MaterialSymbol name="download" size={16} />} onClick={() => downloadBlob(`${title}.pdf`, blob)}>Download</CustomButton>
            </Box>
          ) : !loaded ? (
            <Skeleton variant="rectangular" aria-label="Loading the document" sx={{ mx: 'auto', width: '100%', maxWidth: 595, aspectRatio: '1 / 1.414' }} />
          ) : (
            <Box sx={pagesSx}>
              {loaded.pages.map((item, index) => (
                <PageCanvas
                  key={index}
                  page={item}
                  scale={scale}
                  rotation={rotation}
                  root={pane}
                  onShell={(el) => { pageEls.current[index] = el; }}
                />
              ))}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}
