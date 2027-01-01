import React from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ZoomableImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  className?: string;
  frameClassName?: string;
  fallback?: React.ReactNode;
  dialogLabel?: string;
  buttonLabel?: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.5;

export const ZoomableImage: React.FC<ZoomableImageProps> = ({
  src,
  alt,
  width,
  height,
  loading = 'lazy',
  decoding = 'async',
  className = '',
  frameClassName = '',
  fallback,
  dialogLabel = 'Zoomed image view',
  buttonLabel = 'Zoom image',
}) => {
  const [failed, setFailed] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [scale, setScale] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState(false);

  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const dragStartRef = React.useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);

  const clampPan = React.useCallback((nextX: number, nextY: number, targetScale: number) => {
    if (targetScale <= 1 || !stageRef.current) {
      return { x: 0, y: 0 };
    }
    const rect = stageRef.current.getBoundingClientRect();
    const maxX = Math.max(0, (rect.width * (targetScale - 1)) / 2);
    const maxY = Math.max(0, (rect.height * (targetScale - 1)) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  }, []);

  const applyZoom = React.useCallback(
    (nextScale: number) => {
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(nextScale * 100) / 100));
      setScale(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan],
  );

  const resetView = React.useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const closeLightbox = React.useCallback(() => {
    setOpen(false);
    setDragging(false);
    dragStartRef.current = null;
    resetView();
    window.requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, [resetView]);

  // Body scroll lock without horizontal layout shift
  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
    };
  }, [open]);

  // Keyboard shortcuts
  React.useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoom(scale + ZOOM_STEP);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoom(scale - ZOOM_STEP);
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, scale, applyZoom, resetView, closeLightbox]);

  // Wheel zoom (non-passive so background page never scrolls)
  React.useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setScale((prev) => {
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((prev + delta) * 100) / 100));
        setPan((prevPan) => clampPan(prevPan.x, prevPan.y, next));
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open, clampPan]);

  const handlePointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
    if (scale > 1) {
      setDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 5) {
      start.moved = true;
    }
    if (scale > 1) {
      setPan(clampPan(start.panX + dx, start.panY + dy, scale));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLImageElement>) => {
    const start = dragStartRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStartRef.current = null;
    setDragging(false);

    if (start && !start.moved) {
      if (scale > 1) {
        resetView();
      } else {
        applyZoom(2);
      }
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current = null;
    setDragging(false);
  };

  if (failed && fallback) {
    return <>{fallback}</>;
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={buttonLabel}
        className={`group relative block cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 ${frameClassName}`}
      >
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding={decoding}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={className}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-950/70 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-sm opacity-85 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <ZoomIn className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Zoom</span>
        </span>
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={dialogLabel}
            className="fixed inset-0 z-[100] flex flex-col bg-slate-950/92 backdrop-blur-sm text-white"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeLightbox();
              }
            }}
          >
            {/* Top controls bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-slate-950/80 shrink-0">
              <p className="text-xs sm:text-sm text-slate-300 truncate min-w-0">
                Click or scroll to zoom · Drag when zoomed
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyZoom(scale - ZOOM_STEP)}
                  disabled={scale <= MIN_ZOOM}
                  aria-label="Zoom out"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span
                  aria-live="polite"
                  className="w-12 text-center font-mono text-xs font-semibold tabular-nums text-slate-200"
                >
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => applyZoom(scale + ZOOM_STEP)}
                  disabled={scale >= MAX_ZOOM}
                  aria-label="Zoom in"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={resetView}
                  disabled={scale === 1 && pan.x === 0 && pan.y === 0}
                  aria-label="Reset zoom"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/15 bg-white/5 text-white hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Close zoomed image"
                  className="ml-1 inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Image viewport stage */}
            <div
              ref={stageRef}
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  closeLightbox();
                }
              }}
              className={`flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden p-4 sm:p-6 select-none ${
                scale > 1 ? 'touch-none' : ''
              }`}
            >
              <img
                src={src}
                alt={alt}
                draggable={false}
                referrerPolicy="no-referrer"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
                  transition: dragging ? 'none' : 'transform 180ms ease-out',
                }}
                className={`max-h-full max-w-full w-auto h-auto object-contain rounded-lg shadow-2xl brightness-[1.03] contrast-[1.05] saturate-[1.06] ${
                  scale > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
                }`}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
