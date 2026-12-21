import React, { useEffect, useRef, useState } from 'react';
import type { RenderTask } from 'pdfjs-dist';
import { loadPdfDocumentFromBlob, PdfDocumentProxy } from '../utils/pdfRenderer';

interface DevicePdfCanvasViewerProps {
  blob?: Blob | null;
  fallbackUrl?: string;
  title: string;
  fullscreen?: boolean;
}

export const DevicePdfCanvasViewer: React.FC<DevicePdfCanvasViewerProps> = ({
  blob,
  fallbackUrl,
  title,
  fullscreen = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PdfDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Track container width for crisp responsive fit
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(0, Math.floor(el.clientWidth));
      setContainerWidth((prev) => (Math.abs(prev - next) >= 4 ? next : prev));
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Load PDF document when blob/url changes
  useEffect(() => {
    let cancelled = false;
    setLoadingDoc(true);
    setErrorMsg('');
    setNumPages(0);
    setPageNumber(1);
    setPageInput('1');
    setZoom(1);

    const cleanupDoc = async () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (pdfDocRef.current) {
        const old = pdfDocRef.current;
        pdfDocRef.current = null;
        try {
          await old.destroy();
        } catch {
          // ignore
        }
      }
    };

    (async () => {
      await cleanupDoc();
      try {
        let sourceBlob = blob || null;
        if (!sourceBlob && fallbackUrl) {
          const res = await fetch(fallbackUrl);
          if (!res.ok) throw new Error('PDF লোড করা যায়নি');
          sourceBlob = await res.blob();
        }
        if (!sourceBlob) {
          throw new Error('PDF ফাইল পাওয়া যায়নি।');
        }
        const doc = await loadPdfDocumentFromBlob(sourceBlob);
        if (cancelled) {
          await doc.destroy().catch(() => {});
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setPageNumber(1);
        setPageInput('1');
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'PDF ফাইলটি প্রিভিউ করা যায়নি।';
          setErrorMsg(
            /password/i.test(msg)
              ? 'এই PDF-টি পাসওয়ার্ড সুরক্ষিত হওয়ায় সরাসরি প্রিভিউ করা যাচ্ছে না।'
              : 'এই PDF-টি সরাসরি প্রিভিউ করা যায়নি। নিচের ডাউনলোড বাটন দিয়ে খুলুন।'
          );
        }
      } finally {
        if (!cancelled) setLoadingDoc(false);
      }
    })();

    return () => {
      cancelled = true;
      void cleanupDoc();
    };
  }, [blob, fallbackUrl]);

  // Render active page to canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || numPages < 1 || loadingDoc) return;

    let cancelled = false;
    setRenderingPage(true);

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
    }

    (async () => {
      try {
        const clampedPage = Math.min(Math.max(1, pageNumber), doc.numPages);
        const page = await doc.getPage(clampedPage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availWidth = Math.max(240, (containerWidth || 360) - (fullscreen ? 28 : 18));
        const fitScale = availWidth / baseViewport.width;
        const effectiveScale = Math.min(3.5, Math.max(0.4, fitScale * zoom));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: effectiveScale });
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        const task = page.render({
          canvasContext: ctx,
          viewport,
        });
        renderTaskRef.current = task;
        await task.promise;
        renderTaskRef.current = null;
      } catch (err) {
        const name = (err as { name?: string })?.name || '';
        if (name !== 'RenderingCancelledException' && !cancelled) {
          setErrorMsg('পৃষ্ঠাটি রেন্ডার করতে সমস্যা হয়েছে।');
        }
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pageNumber, zoom, numPages, containerWidth, loadingDoc, fullscreen]);

  // Keyboard navigation in fullscreen
  useEffect(() => {
    if (!fullscreen || numPages < 2) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setPageNumber((p) => {
          const next = Math.min(numPages, p + 1);
          setPageInput(String(next));
          return next;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setPageNumber((p) => {
          const next = Math.max(1, p - 1);
          setPageInput(String(next));
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen, numPages]);

  const goToPage = (target: number) => {
    if (numPages < 1) return;
    const clamped = Math.min(Math.max(1, target), numPages);
    setPageNumber(clamped);
    setPageInput(String(clamped));
  };

  return (
    <div ref={containerRef} className="w-full h-full flex flex-col bg-[#111320] select-none">
      {/* Compact Top Control Bar */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#171a2b] border-b border-emerald-400/25 text-[11px] text-zinc-200 flex-wrap shrink-0">
        <div className="flex items-center gap-1.5 text-emerald-300 font-semibold min-w-0">
          <i className="fa-solid fa-mobile-screen-button text-[10px]"></i>
          <span className="truncate">{fullscreen ? 'ডিভাইস PDF' : 'ডিভাইস PDF প্রিভিউ'}</span>
        </div>

        {numPages > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => goToPage(pageNumber - 1)}
              className="w-7 h-7 rounded-lg bg-[#232740] hover:bg-emerald-500/30 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
              title="আগের পৃষ্ঠা"
            >
              <i className="fa-solid fa-chevron-left text-[10px]"></i>
            </button>
            <div className="flex items-center gap-1 bg-[#0e101c] border border-white/10 rounded-lg px-2 py-0.5">
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={() => {
                  const parsed = parseInt(pageInput, 10);
                  if (Number.isFinite(parsed)) goToPage(parsed);
                  else setPageInput(String(pageNumber));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = parseInt(pageInput, 10);
                    if (Number.isFinite(parsed)) goToPage(parsed);
                    else setPageInput(String(pageNumber));
                  }
                }}
                className="w-8 bg-transparent text-center text-white font-bold text-[11px] outline-none"
                aria-label="পৃষ্ঠা নম্বর"
              />
              <span className="text-zinc-400">/ {numPages}</span>
            </div>
            <button
              type="button"
              disabled={pageNumber >= numPages}
              onClick={() => goToPage(pageNumber + 1)}
              className="w-7 h-7 rounded-lg bg-[#232740] hover:bg-emerald-500/30 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
              title="পরের পৃষ্ঠা"
            >
              <i className="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        )}

        {numPages > 0 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={zoom <= 0.75}
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
              className="w-7 h-7 rounded-lg bg-[#232740] hover:bg-cyan-500/25 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
              title="ছোট করুন"
            >
              <i className="fa-solid fa-magnifying-glass-minus text-[10px]"></i>
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 h-7 rounded-lg bg-[#0e101c] border border-white/10 text-[10px] font-bold text-zinc-200 cursor-pointer"
              title="স্বাভাবিক আকারে ফিরুন"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              disabled={zoom >= 2.5}
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              className="w-7 h-7 rounded-lg bg-[#232740] hover:bg-cyan-500/25 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
              title="বড় করুন"
            >
              <i className="fa-solid fa-magnifying-glass-plus text-[10px]"></i>
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Canvas Viewport */}
      <div className="flex-1 overflow-auto p-2 flex flex-col items-center justify-start relative">
        {loadingDoc ? (
          <div className="flex-1 flex flex-col items-center justify-center text-emerald-300 text-xs gap-2 py-12">
            <i className="fa-solid fa-spinner fa-spin text-xl"></i>
            <span>PDF লোড হচ্ছে...</span>
          </div>
        ) : errorMsg ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-zinc-300 text-xs gap-2 px-4 py-12">
            <i className="fa-solid fa-file-circle-exclamation text-amber-400 text-2xl"></i>
            <p className="m-0 leading-relaxed max-w-xs">{errorMsg}</p>
          </div>
        ) : (
          <div className="relative shadow-2xl rounded overflow-hidden bg-white my-auto">
            <canvas ref={canvasRef} aria-label={title} className="block" />
            {renderingPage && (
              <div className="absolute top-2 right-2 bg-black/70 text-emerald-300 text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                <i className="fa-solid fa-spinner fa-spin"></i>
                <span>রেন্ডার হচ্ছে</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
