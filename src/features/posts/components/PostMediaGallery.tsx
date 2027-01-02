import { ChevronLeft, ChevronRight, Download, Maximize2, Play, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

interface PostMediaGalleryProps {
  postId?: number;
  images?: string[];
  image?: string;
  title: string;
  className?: string;
}

const isVideo = (source: string) => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(source);

const PostMediaGallery: React.FC<PostMediaGalleryProps> = ({ images, image, title, className = '' }) => {
  const media = useMemo(() => (images?.length ? images : image ? [image] : []), [images, image]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
    setZoom(1);
  }, []);

  const showPrevious = useCallback(() => {
    setActiveIndex((index) => (index === null ? null : (index - 1 + media.length) % media.length));
    setZoom(1);
  }, [media.length]);

  const showNext = useCallback(() => {
    setActiveIndex((index) => (index === null ? null : (index + 1) % media.length));
    setZoom(1);
  }, [media.length]);

  const handleZoomIn = () => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.5).toFixed(1))));
  const handleResetZoom = () => setZoom(1);

  const handleDownload = () => {
    if (activeIndex === null) return;
    const url = media[activeIndex];
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title || 'media'}-${activeIndex + 1}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    if (activeIndex === null) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft' && media.length > 1) showPrevious();
      if (e.key === 'ArrowRight' && media.length > 1) showNext();
      if (e.key === '+' || e.key === '=') handleZoomIn();
      if (e.key === '-') handleZoomOut();
      if (e.key === '0') handleResetZoom();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, closeLightbox, showNext, showPrevious, media.length]);

  if (media.length === 0) return null;

  const count = media.length;
  const visibleMedia = media.slice(0, 4);
  const activeSource = activeIndex !== null ? media[activeIndex] : null;
  const activeIsVideo = activeSource ? isVideo(activeSource) : false;

  const gridClass =
    count === 1
      ? 'block'
      : count === 2
        ? 'grid grid-cols-2 gap-[2px] aspect-[4/3] max-h-[480px]'
        : 'grid grid-cols-2 grid-rows-2 gap-[2px] aspect-[4/3] max-h-[480px]';

  return (
    <>
      <div className={`overflow-hidden rounded-2xl border border-line bg-subtle ${className}`}>
        <div className={gridClass}>
          {visibleMedia.map((source, index) => {
            const isLastVisible = index === 3 && count > 4;
            const videoItem = isVideo(source);
            const tileClass = count === 1 ? 'w-full' : count === 3 && index === 0 ? 'row-span-2 h-full' : 'h-full';
            const tileBg = count === 1 && !videoItem ? 'bg-subtle' : 'bg-slate-900';
            return (
              <button
                type="button"
                key={`${source}-${index}`}
                onClick={() => {
                  setActiveIndex(index);
                  setZoom(1);
                }}
                className={`group relative block overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${tileBg} ${tileClass}`}
                aria-label={`Open media ${index + 1} of ${count}`}
              >
                {videoItem ? (
                  <>
                    <video
                      className={count === 1 ? 'max-h-[580px] w-full object-contain' : 'h-full w-full object-cover'}
                      preload="metadata"
                      muted
                    >
                      <source src={source} />
                    </video>
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/35">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-slate-900">
                        <Play className="ml-0.5 h-5 w-5 fill-slate-900" />
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <img
                      src={source}
                      alt={`${title} ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                      className={count === 1 ? 'block max-h-[580px] w-full object-cover' : 'h-full w-full object-cover'}
                    />
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-black/55 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Maximize2 size={14} />
                    </span>
                  </>
                )}
                {isLastVisible && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-2xl font-bold text-white sm:text-3xl">
                    +{count - 4}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {activeIndex !== null &&
        activeSource &&
        createPortal(
          <div
            className="fixed inset-0 z-100 flex flex-col bg-slate-950/95"
            role="dialog"
            aria-modal="true"
            aria-label="Media lightbox"
            onClick={closeLightbox}
          >
            <div
              className="flex shrink-0 items-center justify-between border-b border-white/15 px-4 py-3 text-white sm:px-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums">
                  {activeIndex + 1} / {count}
                </span>
                {title && <span className="hidden max-w-md truncate text-sm text-white/80 sm:block">{title}</span>}
              </div>

              <div className="flex items-center gap-1">
                {!activeIsVideo && (
                  <>
                    <button
                      type="button"
                      onClick={handleZoomOut}
                      disabled={zoom <= 0.5}
                      className="rounded-md p-2.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-35"
                      title="Zoom out (-)"
                      aria-label="Zoom out"
                    >
                      <ZoomOut size={18} />
                    </button>
                    <span className="hidden w-11 text-center text-xs font-medium tabular-nums text-white/75 sm:inline">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={handleZoomIn}
                      disabled={zoom >= 3}
                      className="rounded-md p-2.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-35"
                      title="Zoom in (+)"
                      aria-label="Zoom in"
                    >
                      <ZoomIn size={18} />
                    </button>
                    {zoom !== 1 && (
                      <button
                        type="button"
                        onClick={handleResetZoom}
                        className="rounded-md p-2.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                        title="Reset zoom (0)"
                        aria-label="Reset zoom"
                      >
                        <RotateCcw size={17} />
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-md p-2.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  title="Download media"
                  aria-label="Download media"
                >
                  <Download size={18} />
                </button>
                <button
                  type="button"
                  onClick={closeLightbox}
                  className="rounded-md p-2.5 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  title="Close (Esc)"
                  aria-label="Close lightbox"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
              {count > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrevious();
                  }}
                  className="absolute left-3 z-10 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20 sm:left-6"
                  aria-label="Previous media"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              <div
                className="flex max-h-full max-w-full items-center justify-center"
                onClick={(e) => e.stopPropagation()}
              >
                {activeIsVideo ? (
                  <video key={activeSource} controls autoPlay className="max-h-[75vh] max-w-[90vw] rounded-xl">
                    <source src={activeSource} />
                  </video>
                ) : (
                  <img
                    src={activeSource}
                    alt={`${title} ${activeIndex + 1}`}
                    onDoubleClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
                    style={{ transform: `scale(${zoom})` }}
                    className="max-h-[75vh] max-w-[90vw] cursor-zoom-in select-none rounded-xl object-contain transition-transform duration-200"
                  />
                )}
              </div>

              {count > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showNext();
                  }}
                  className="absolute right-3 z-10 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20 sm:right-6"
                  aria-label="Next media"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>

            {count > 1 && (
              <div
                className="flex shrink-0 items-center justify-center gap-2 overflow-x-auto border-t border-white/15 px-4 py-3 custom-scrollbar"
                onClick={(e) => e.stopPropagation()}
              >
                {media.map((src, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={`${src}-thumb-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx);
                        setZoom(1);
                      }}
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition-opacity ${
                        isCurrent ? 'border-indigo-400 opacity-100' : 'border-transparent opacity-55 hover:opacity-90'
                      }`}
                      aria-label={`View media ${idx + 1}`}
                    >
                      {isVideo(src) ? (
                        <span className="flex h-full w-full items-center justify-center bg-slate-800 text-white">
                          <Play size={16} className="fill-white" />
                        </span>
                      ) : (
                        <img
                          src={src}
                          alt={`Thumbnail ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
};

export default PostMediaGallery;
