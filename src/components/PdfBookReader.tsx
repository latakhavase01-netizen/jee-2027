import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

interface PdfBookReaderProps {
  title: string;
  subtitle?: string;
  blob?: Blob | null;
  url?: string;
  initialPage?: number;
  bookmarks?: number[];
  onPageChange?: (page: number) => void;
  onToggleBookmark?: (page: number) => void;
  onDownload?: () => void;
  onClose: () => void;
}

interface OutlineItem {
  title: string;
  pageNumber: number | null;
}

export const PdfBookReader: React.FC<PdfBookReaderProps> = ({
  title,
  subtitle,
  blob,
  url,
  initialPage = 1,
  bookmarks = [],
  onPageChange,
  onToggleBookmark,
  onDownload,
  onClose,
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNum, setPageNum] = useState(Math.max(1, initialPage));
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState(1.2);
  const [rotation, setRotation] = useState(0);
  const [readerTint, setReaderTint] = useState<'normal' | 'sepia' | 'night'>('normal');
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sidebars (TOC / Bookmarks / Search)
  const [sidePanel, setSidePanel] = useState<'none' | 'outline' | 'bookmarks' | 'search'>('none');
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatches, setSearchMatches] = useState<Array<{ page: number; snippet: string }>>([]);
  const [searching, setSearching] = useState(false);
  const searchAbortRef = useRef(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  // Load PDF document lazily using ArrayBuffer / URL (handles 500–1000+ pages smoothly)
  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        if (blob) {
          const data = new Uint8Array(await blob.arrayBuffer());
          loadingTask = pdfjsLib.getDocument({
            data,
            disableAutoFetch: true,
            disableStream: false,
          });
        } else if (url) {
          loadingTask = pdfjsLib.getDocument({
            url,
            disableAutoFetch: true,
            disableStream: false,
          });
        } else {
          setError('No PDF file data available.');
          setLoading(false);
          return;
        }

        const doc = await loadingTask.promise;
        if (cancelled) {
          await doc.cleanup();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        const startPage = Math.min(Math.max(1, initialPage), doc.numPages);
        setPageNum(startPage);
        setPageInput(String(startPage));

        // Load Table of Contents outline if present
        try {
          const rawOutline = await doc.getOutline();
          if (rawOutline && rawOutline.length > 0 && !cancelled) {
            const parsed: OutlineItem[] = [];
            for (const item of rawOutline.slice(0, 120)) {
              let destPage: number | null = null;
              try {
                const dest =
                  typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest;
                if (Array.isArray(dest) && dest[0]) {
                  const idx = await doc.getPageIndex(dest[0]);
                  destPage = idx + 1;
                }
              } catch {
                // Skip unresolved destination
              }
              parsed.push({ title: item.title || 'Section', pageNumber: destPage });
            }
            setOutline(parsed);
          }
        } catch {
          // Outline optional
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to open PDF document.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
      searchAbortRef.current = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [blob, url]);

  // Clean up PDF proxy when component unmounts
  useEffect(() => {
    return () => {
      if (pdfDoc) {
        pdfDoc.cleanup().catch(() => {});
      }
    };
  }, [pdfDoc]);

  // Render active page on demand (canceling stale render tasks cleanly)
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || pageNum < 1 || pageNum > numPages) return;
    let active = true;

    const renderPage = async () => {
      setRendering(true);
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore cancel error
          }
        }
        const page = await pdfDoc.getPage(pageNum);
        if (!active) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale, rotation });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const task = page.render({ canvasContext: ctx, viewport, canvas });
        renderTaskRef.current = task;
        await task.promise;
        page.cleanup();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.toLowerCase().includes('cancel') && active) {
          setError(`Failed to render page ${pageNum}: ${msg}`);
        }
      } finally {
        if (active) setRendering(false);
      }
    };

    void renderPage();
    return () => {
      active = false;
    };
  }, [pdfDoc, pageNum, numPages, scale, rotation]);

  const goToPage = useCallback(
    (target: number) => {
      if (!numPages) return;
      const clamped = Math.min(numPages, Math.max(1, target));
      setPageNum(clamped);
      setPageInput(String(clamped));
      onPageChange?.(clamped);
    },
    [numPages, onPageChange]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goToPage(pageNum + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(pageNum - 1);
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(2.5, +(s + 0.15).toFixed(2)));
      } else if (e.key === '-') {
        setScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pageNum, goToPage, onClose]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfDoc || !searchQuery.trim()) return;
    searchAbortRef.current = false;
    setSearching(true);
    setSearchMatches([]);
    const q = searchQuery.trim().toLowerCase();
    const matches: Array<{ page: number; snippet: string }> = [];

    for (let p = 1; p <= pdfDoc.numPages; p++) {
      if (searchAbortRef.current || matches.length >= 60) break;
      try {
        const page = await pdfDoc.getPage(p);
        const textContent = await page.getTextContent();
        const combined = textContent.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ');
        const idx = combined.toLowerCase().indexOf(q);
        if (idx >= 0) {
          const start = Math.max(0, idx - 32);
          const snippet = combined.slice(start, start + 96).trim();
          matches.push({ page: p, snippet });
          setSearchMatches([...matches]);
        }
        page.cleanup();
      } catch {
        // continue scanning
      }
    }
    setSearching(false);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const isBookmarked = bookmarks.includes(pageNum);

  const canvasFilter =
    readerTint === 'sepia'
      ? 'sepia(0.35) contrast(0.96) brightness(0.97)'
      : readerTint === 'night'
      ? 'invert(0.9) hue-rotate(180deg) contrast(0.92)'
      : 'none';

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col text-white"
    >
      {/* Top Toolbar */}
      <div className="h-14 px-3 sm:px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setSidePanel((p) => (p === 'outline' ? 'none' : 'outline'))}
            title="Table of Contents"
            className={`p-2 rounded-lg transition-colors ${
              sidePanel === 'outline' ? 'bg-[#3555e8] text-white' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setSidePanel((p) => (p === 'bookmarks' ? 'none' : 'bookmarks'))}
            title="Bookmarks"
            className={`p-2 rounded-lg transition-colors ${
              sidePanel === 'bookmarks' ? 'bg-[#3555e8] text-white' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Bookmark className="w-4 h-4" />
          </button>
          <button
            onClick={() => setSidePanel((p) => (p === 'search' ? 'none' : 'search'))}
            title="Search inside PDF"
            className={`p-2 rounded-lg transition-colors ${
              sidePanel === 'search' ? 'bg-[#3555e8] text-white' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>
          <div className="min-w-0 ml-1">
            <div className="text-xs sm:text-sm font-bold truncate max-w-[160px] sm:max-w-[300px]">{title}</div>
            <div className="text-[10px] text-slate-400 truncate max-w-[220px] sm:max-w-[360px]">
              {subtitle ? `${subtitle} · ` : ''}
              {numPages > 0 ? `${numPages} pages · On-demand high-speed engine` : 'Loading document...'}
            </div>
          </div>
        </div>

        {/* Center Page Navigation */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => goToPage(pageNum - 1)}
            disabled={pageNum <= 1}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
            title="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = parseInt(pageInput, 10);
              if (!Number.isNaN(parsed)) goToPage(parsed);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) goToPage(parsed);
                else setPageInput(String(pageNum));
              }}
              className="w-14 px-2 py-1 text-center text-xs font-mono font-bold rounded-lg bg-slate-800 border border-slate-700 text-white"
            />
            <span className="text-xs text-slate-400 font-mono">/ {numPages || '—'}</span>
          </form>
          <button
            onClick={() => goToPage(pageNum + 1)}
            disabled={pageNum >= numPages}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
            title="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right Zoom, Tint, Bookmark & Close Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-1 bg-slate-800 rounded-lg p-0.5">
            <button
              onClick={() => setScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))}
              className="p-1.5 rounded-md hover:bg-slate-700"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono w-10 text-center">{Math.round(scale * 100)}%</span>
            <button
              onClick={() => setScale((s) => Math.min(2.5, +(s + 0.15).toFixed(2)))}
              className="p-1.5 rounded-md hover:bg-slate-700"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="hidden sm:inline-flex p-2 rounded-lg hover:bg-slate-800 text-slate-300"
            title="Rotate 90°"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <select
            value={readerTint}
            onChange={(e) => setReaderTint(e.target.value as 'normal' | 'sepia' | 'night')}
            className="hidden sm:block px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-semibold text-white"
          >
            <option value="normal">Light Page</option>
            <option value="sepia">Eye Comfort</option>
            <option value="night">Night Invert</option>
          </select>

          {onToggleBookmark && (
            <button
              onClick={() => onToggleBookmark(pageNum)}
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              className={`p-2 rounded-lg transition-colors ${
                isBookmarked ? 'bg-amber-500 text-white' : 'hover:bg-slate-800 text-slate-300'
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>
          )}

          {onDownload && (
            <button
              onClick={onDownload}
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-300"
              title="Download PDF"
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={toggleFullscreen}
            className="hidden sm:inline-flex p-2 rounded-lg hover:bg-slate-800 text-slate-300"
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white ml-1"
            title="Close PDF Reader"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Body: Optional Sidebar + Scrollable Canvas Stage */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {sidePanel !== 'none' && (
          <aside className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {sidePanel === 'outline'
                  ? 'Contents / Chapters'
                  : sidePanel === 'bookmarks'
                  ? `Bookmarks (${bookmarks.length})`
                  : 'Search Document'}
              </span>
              <button onClick={() => setSidePanel('none')} className="p-1 text-slate-400 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
              {sidePanel === 'outline' && (
                <>
                  {outline.length === 0 ? (
                    <div className="text-slate-400 p-3 text-center">
                      No embedded PDF bookmarks found. Use quick page jump below:
                      <div className="grid grid-cols-3 gap-1.5 mt-3">
                        {[1, Math.ceil(numPages * 0.25), Math.ceil(numPages * 0.5), Math.ceil(numPages * 0.75), numPages]
                          .filter((p, idx, arr) => p >= 1 && arr.indexOf(p) === idx)
                          .map((p) => (
                            <button
                              key={p}
                              onClick={() => goToPage(p)}
                              className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-mono text-[11px]"
                            >
                              p. {p}
                            </button>
                          ))}
                      </div>
                    </div>
                  ) : (
                    outline.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => item.pageNumber && goToPage(item.pageNumber)}
                        className="w-full text-left px-3 py-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{item.title}</span>
                        {item.pageNumber && (
                          <span className="font-mono text-[10px] text-blue-400 shrink-0">p.{item.pageNumber}</span>
                        )}
                      </button>
                    ))
                  )}
                </>
              )}

              {sidePanel === 'bookmarks' && (
                <>
                  {bookmarks.length === 0 ? (
                    <p className="text-slate-400 text-center py-6">
                      Tap the bookmark icon in the toolbar to save important pages or formulas.
                    </p>
                  ) : (
                    bookmarks
                      .slice()
                      .sort((a, b) => a - b)
                      .map((p) => (
                        <button
                          key={p}
                          onClick={() => goToPage(p)}
                          className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between ${
                            p === pageNum ? 'bg-[#3555e8] text-white' : 'bg-slate-800 hover:bg-slate-700'
                          }`}
                        >
                          <span className="font-semibold">Page {p}</span>
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                      ))
                  )}
                </>
              )}

              {sidePanel === 'search' && (
                <div className="space-y-3">
                  <form onSubmit={handleSearch} className="flex gap-1.5">
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search formula, topic..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs"
                    />
                    <button
                      type="submit"
                      disabled={searching}
                      className="px-3 py-1.5 rounded-lg bg-[#3555e8] hover:bg-[#2a47d6] font-semibold"
                    >
                      {searching ? '...' : 'Go'}
                    </button>
                  </form>
                  {searching && (
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Scanning pages... ({searchMatches.length} hits)</span>
                      <button
                        onClick={() => {
                          searchAbortRef.current = true;
                          setSearching(false);
                        }}
                        className="text-rose-400 underline"
                      >
                        Stop
                      </button>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {searchMatches.map((m, idx) => (
                      <button
                        key={`${m.page}_${idx}`}
                        onClick={() => goToPage(m.page)}
                        className="w-full text-left p-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800"
                      >
                        <div className="font-mono text-[10px] text-blue-400 font-bold mb-0.5">Page {m.page}</div>
                        <div className="text-[11px] text-slate-300 line-clamp-2">{m.snippet}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Canvas Viewport */}
        <div className="flex-1 overflow-auto flex flex-col items-center p-4 sm:p-6 bg-slate-950/70">
          {loading ? (
            <div className="my-auto flex flex-col items-center gap-3 text-slate-300">
              <Loader2 className="w-8 h-8 animate-spin text-[#3555e8]" />
              <div className="text-sm font-semibold">Opening PDF in high-speed page reader...</div>
            </div>
          ) : error ? (
            <div className="my-auto max-w-md bg-rose-950/50 border border-rose-800 rounded-2xl p-6 text-center">
              <div className="text-sm font-bold text-rose-200 mb-2">Could not open PDF</div>
              <p className="text-xs text-rose-300">{error}</p>
            </div>
          ) : (
            <div className="relative shadow-2xl rounded-lg overflow-hidden bg-white">
              {rendering && (
                <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-slate-900/80 text-[11px] font-semibold flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> Rendering p.{pageNum}
                </div>
              )}
              <canvas ref={canvasRef} style={{ filter: canvasFilter }} className="block" />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Quick Scrubber Bar (ideal for jumping smoothly across 500–1000+ pages!) */}
      {numPages > 1 && (
        <div className="h-11 px-4 bg-slate-900 border-t border-slate-800 flex items-center gap-3 shrink-0">
          <span className="text-[11px] font-mono text-slate-400 shrink-0">1</span>
          <input
            type="range"
            min={1}
            max={numPages}
            value={pageNum}
            onChange={(e) => goToPage(Number(e.target.value))}
            className="flex-1 accent-[#3555e8]"
          />
          <span className="text-[11px] font-mono text-slate-400 shrink-0">{numPages}</span>
        </div>
      )}
    </div>
  );
};
