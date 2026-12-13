import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Expand, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { PdfQuestionSlice } from '../data/rankers/types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

// Module-level caches so navigating Q1 -> Q75 renders in 0ms without re-downloading or re-rasterizing pages
const pdfDocPromiseCache = new Map<string, Promise<pdfjsLib.PDFDocumentProxy>>();
const pageCanvasCache = new Map<string, HTMLCanvasElement>();
const pageRenderPromiseCache = new Map<string, Promise<HTMLCanvasElement>>();

const RENDER_SCALE = 2.35;

async function getPdfDocumentCached(pdfUrl: string): Promise<pdfjsLib.PDFDocumentProxy> {
  let promise = pdfDocPromiseCache.get(pdfUrl);
  if (!promise) {
    const task = pdfjsLib.getDocument({
      url: pdfUrl,
      disableAutoFetch: false,
      disableStream: false,
    });
    promise = task.promise.catch((err) => {
      pdfDocPromiseCache.delete(pdfUrl);
      throw err;
    });
    pdfDocPromiseCache.set(pdfUrl, promise);
  }
  return promise;
}

async function getRenderedPageCanvas(pdfUrl: string, pageNumber: number): Promise<HTMLCanvasElement> {
  const key = `${pdfUrl}::p${pageNumber}`;
  const existing = pageCanvasCache.get(key);
  if (existing) return existing;

  let inFlight = pageRenderPromiseCache.get(key);
  if (!inFlight) {
    inFlight = (async () => {
      const doc = await getPdfDocumentCached(pdfUrl);
      const safePage = Math.max(1, Math.min(pageNumber, doc.numPages));
      const page = await doc.getPage(safePage);
      const viewport = page.getViewport({ scale: RENDER_SCALE });
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.round(viewport.width);
      offscreen.height = Math.round(viewport.height);
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('Unable to acquire 2D canvas context');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, offscreen.width, offscreen.height);
      await page.render({ canvasContext: ctx, viewport, canvas: offscreen }).promise;

      // Bound cache size cleanly (max 16 rendered pages across tests in memory)
      if (pageCanvasCache.size >= 16) {
        const oldestKey = pageCanvasCache.keys().next().value;
        if (oldestKey) pageCanvasCache.delete(oldestKey);
      }
      pageCanvasCache.set(key, offscreen);
      pageRenderPromiseCache.delete(key);
      return offscreen;
    })().catch((err) => {
      pageRenderPromiseCache.delete(key);
      throw err;
    });
    pageRenderPromiseCache.set(key, inFlight);
  }
  return inFlight;
}

/** Background pre-warm helper for snappy Next-Question transitions */
export function prewarmPdfPage(pdfUrl: string, pageNumber: number): void {
  void getRenderedPageCanvas(pdfUrl, pageNumber).catch(() => {});
}

interface PdfQuestionSliceViewerProps {
  pdfUrl: string;
  slices: PdfQuestionSlice[];
  qNo: number;
  compact?: boolean;
  showFullPageButton?: boolean;
}

const SingleSliceCanvas: React.FC<{
  pdfUrl: string;
  slice: PdfQuestionSlice;
  qNo: number;
  sliceIdx: number;
}> = ({ pdfUrl, slice, qNo, sliceIdx }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getRenderedPageCanvas(pdfUrl, slice.pageNumber)
      .then((pageCanvas) => {
        if (cancelled) return;
        const target = canvasRef.current;
        if (!target) return;

        const sx = Math.max(0, Math.floor(slice.rect.x * pageCanvas.width));
        const sy = Math.max(0, Math.floor(slice.rect.y * pageCanvas.height));
        const sw = Math.min(pageCanvas.width - sx, Math.ceil(slice.rect.w * pageCanvas.width));
        const sh = Math.min(pageCanvas.height - sy, Math.ceil(slice.rect.h * pageCanvas.height));

        if (sw <= 4 || sh <= 4) {
          setError('Invalid question slice bounds.');
          setLoading(false);
          return;
        }

        target.width = sw;
        target.height = sh;
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sw, sh);
          ctx.drawImage(pageCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load original PDF question scan.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, slice.pageNumber, slice.rect.x, slice.rect.y, slice.rect.w, slice.rect.h]);

  return (
    <div className="relative w-full bg-white rounded-xl overflow-hidden border border-slate-200/80">
      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-xs font-medium text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#1e3a8a]" />
          Loading Q{qNo} original print (p.{slice.pageNumber})…
        </div>
      )}
      {error && (
        <div className="p-4 text-xs text-rose-600 bg-rose-50">{error}</div>
      )}
      <canvas
        ref={canvasRef}
        aria-label={`Question ${qNo} original print part ${sliceIdx + 1}`}
        className={`w-full h-auto block select-none transition-opacity duration-150 ${
          loading ? 'opacity-0 h-0' : 'opacity-100'
        }`}
        style={{
          filter: 'contrast(1.12) brightness(1.03)',
        }}
      />
    </div>
  );
};

interface PdfTightFigureCropProps {
  pdfUrl: string;
  slice: PdfQuestionSlice;
  alt: string;
  variant?: 'figure' | 'option';
}

/**
 * Renders ONLY a tightly cropped figure/diagram/graph/structure or individual visual option
 * from the source PDF onto a crisp transparent/white canvas (never a full scanned page).
 */
export const PdfTightFigureCrop: React.FC<PdfTightFigureCropProps> = ({
  pdfUrl,
  slice,
  alt,
  variant = 'figure',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    getRenderedPageCanvas(pdfUrl, slice.pageNumber)
      .then((pageCanvas) => {
        if (cancelled) return;
        const target = canvasRef.current;
        if (!target) return;

        const sx = Math.max(0, Math.floor(slice.rect.x * pageCanvas.width));
        const sy = Math.max(0, Math.floor(slice.rect.y * pageCanvas.height));
        const sw = Math.min(pageCanvas.width - sx, Math.ceil(slice.rect.w * pageCanvas.width));
        const sh = Math.min(pageCanvas.height - sy, Math.ceil(slice.rect.h * pageCanvas.height));
        if (sw <= 2 || sh <= 2) {
          setLoading(false);
          return;
        }

        target.width = sw;
        target.height = sh;
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sw, sh);
          ctx.drawImage(pageCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        }
        setDims({ w: sw, h: sh });
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, slice.pageNumber, slice.rect.x, slice.rect.y, slice.rect.w, slice.rect.h]);

  if (variant === 'option') {
    const cssWidth = dims ? Math.min(340, Math.max(48, Math.round(dims.w * 0.56))) : undefined;
    return (
      <span className="inline-flex items-center min-h-[24px]">
        {loading && (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
            <Loader2 className="w-3 h-3 animate-spin" />
            Rendering expression…
          </span>
        )}
        <canvas
          ref={canvasRef}
          aria-label={alt}
          className={`block h-auto max-h-24 w-auto max-w-full rounded select-none mix-blend-multiply dark:mix-blend-normal dark:rounded-md dark:p-1 dark:bg-white transition-opacity duration-150 ${
            loading ? 'opacity-0 w-0 h-0' : 'opacity-100'
          }`}
          style={{
            width: cssWidth ? `${cssWidth}px` : undefined,
            filter: 'contrast(1.18) brightness(1.04)',
          }}
        />
      </span>
    );
  }

  const figMaxWidth = dims ? Math.min(540, Math.max(220, Math.round(dims.w * 0.68))) : 440;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 sm:p-4 space-y-2">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        Original Figure / Graph / Structure
      </div>
      <div className="flex justify-center">
        {loading && (
          <div className="py-6 text-xs text-slate-400 inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#0f2342]" />
            Loading figure…
          </div>
        )}
        <canvas
          ref={canvasRef}
          aria-label={alt}
          className={`block h-auto max-w-full select-none transition-opacity duration-150 ${
            loading ? 'opacity-0 h-0' : 'opacity-100'
          }`}
          style={{
            width: `${figMaxWidth}px`,
            filter: 'contrast(1.15) brightness(1.03)',
          }}
        />
      </div>
    </div>
  );
};

export const PdfQuestionSliceViewer: React.FC<PdfQuestionSliceViewerProps> = ({
  pdfUrl,
  slices,
  qNo,
  compact = false,
  showFullPageButton = true,
}) => {
  const [fullPageOpen, setFullPageOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const fullCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fullLoading, setFullLoading] = useState(false);

  const primaryPage = slices[0]?.pageNumber ?? 1;

  useEffect(() => {
    if (!fullPageOpen) return;
    let cancelled = false;
    setFullLoading(true);
    getRenderedPageCanvas(pdfUrl, primaryPage)
      .then((pageCanvas) => {
        if (cancelled || !fullCanvasRef.current) return;
        const target = fullCanvasRef.current;
        target.width = pageCanvas.width;
        target.height = pageCanvas.height;
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.drawImage(pageCanvas, 0, 0);
        }
        setFullLoading(false);
      })
      .catch(() => {
        if (!cancelled) setFullLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fullPageOpen, pdfUrl, primaryPage]);

  return (
    <div className="space-y-2">
      <div className={`space-y-2 ${compact ? 'max-w-xl' : 'max-w-2xl'}`}>
        {slices.map((slice, idx) => (
          <SingleSliceCanvas
            key={`${pdfUrl}-${qNo}-${idx}-${slice.pageNumber}`}
            pdfUrl={pdfUrl}
            slice={slice}
            qNo={qNo}
            sliceIdx={idx}
          />
        ))}
      </div>

      {showFullPageButton && (
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Original PDF Scan · Page {primaryPage}
            {slices.length > 1 && slices[1].pageNumber !== primaryPage ? `–${slices[1].pageNumber}` : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setFullPageOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1e3a8a] font-semibold transition-colors"
          >
            <Expand className="w-3 h-3" />
            Inspect Full Page
          </button>
        </div>
      )}

      {fullPageOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-xs flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-[#0f2357] text-white border-b border-blue-900">
            <div className="text-xs sm:text-sm font-bold">
              Question {qNo} · Original PDF Page {primaryPage}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono font-bold w-12 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFullPageOpen(false)}
                className="ml-2 p-1.5 rounded-lg bg-white/15 hover:bg-rose-500"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-4 flex justify-center items-start">
            {fullLoading && (
              <div className="py-16 text-white text-xs inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Rendering full PDF page…
              </div>
            )}
            <canvas
              ref={fullCanvasRef}
              className="bg-white rounded-xl shadow-2xl transition-all"
              style={{
                width: `${Math.round(zoom * 820)}px`,
                maxWidth: 'none',
                filter: 'contrast(1.08) brightness(1.02)',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
