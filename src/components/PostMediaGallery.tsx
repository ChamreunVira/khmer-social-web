import {
    ChevronLeft,
    ChevronRight,
    Download,
    Maximize2,
    Play,
    RotateCcw,
    X,
    ZoomIn,
    ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

interface PostMediaGalleryProps {
    postId?: number;
    images?: string[];
    image?: string;
    title: string;
    className?: string;
}

const isVideo = (source: string) => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(source);

const PostMediaGallery: React.FC<PostMediaGalleryProps> = ({
    images,
    image,
    title,
    className = "",
}) => {
    const media = useMemo(
        () => (images?.length ? images : image ? [image] : []),
        [images, image]
    );
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [zoom, setZoom] = useState<number>(1);

    const closeLightbox = useCallback(() => {
        setActiveIndex(null);
        setZoom(1);
    }, []);

    const showPrevious = useCallback(() => {
        setActiveIndex((index) =>
            index === null ? null : (index - 1 + media.length) % media.length
        );
        setZoom(1);
    }, [media.length]);

    const showNext = useCallback(() => {
        setActiveIndex((index) =>
            index === null ? null : (index + 1) % media.length
        );
        setZoom(1);
    }, [media.length]);

    const handleZoomIn = () => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))));
    const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.5).toFixed(1))));
    const handleResetZoom = () => setZoom(1);

    const handleDownload = () => {
        if (activeIndex === null) return;
        const url = media[activeIndex];
        const link = document.createElement("a");
        link.href = url;
        link.download = `${title || "media"}-${activeIndex + 1}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    useEffect(() => {
        if (activeIndex === null) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") closeLightbox();
            if (e.key === "ArrowLeft" && media.length > 1) showPrevious();
            if (e.key === "ArrowRight" && media.length > 1) showNext();
            if (e.key === "+" || e.key === "=") handleZoomIn();
            if (e.key === "-") handleZoomOut();
            if (e.key === "0") handleResetZoom();
        };

        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [activeIndex, closeLightbox, showNext, showPrevious, media.length]);

    if (media.length === 0) return null;

    const visibleMedia = media.slice(0, 4);
    const activeSource = activeIndex !== null ? media[activeIndex] : null;
    const activeIsVideo = activeSource ? isVideo(activeSource) : false;

    return (
        <>
            <div
                className={`overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 ${className}`}
            >
                <div className={media.length === 1 ? "" : "grid grid-cols-2 gap-1"}>
                    {visibleMedia.map((source, index) => {
                        const isLastVisible = index === 3 && media.length > 4;
                        const videoItem = isVideo(source);
                        return (
                            <button
                                type="button"
                                key={`${source}-${index}`}
                                onClick={() => {
                                    setActiveIndex(index);
                                    setZoom(1);
                                }}
                                className={`group relative block overflow-hidden bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                                    media.length === 3 && index === 0 ? "row-span-2" : ""
                                } ${media.length === 1 ? "w-full" : "aspect-square"}`}
                                aria-label={`Open media ${index + 1} of ${media.length}`}
                            >
                                {videoItem ? (
                                    <>
                                        <video
                                            className="h-full w-full object-cover"
                                            preload="metadata"
                                            muted
                                        >
                                            <source src={source} />
                                        </video>
                                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/35 transition-colors">
                                            <span className="w-12 h-12 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                                                <Play className="w-5 h-5 fill-slate-900 ml-0.5" />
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
                                            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                                                media.length === 1 ? "max-h-[520px]" : ""
                                            }`}
                                        />
                                        <span className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg bg-black/55 text-white backdrop-blur-sm">
                                            <Maximize2 size={14} />
                                        </span>
                                    </>
                                )}
                                {isLastVisible && (
                                    <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-2xl sm:text-3xl font-bold text-white backdrop-blur-[1px]">
                                        +{media.length - 4}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {activeIndex !== null && activeSource && (
                <div
                    className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Media lightbox"
                    onClick={closeLightbox}
                >
                    {/* Top Toolbar */}
                    <div
                        className="flex items-center justify-between px-4 sm:px-6 py-3.5 text-white border-b border-white/10 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <span className="px-2.5 py-1 rounded-full bg-white/10 text-xs font-semibold tabular-nums">
                                {activeIndex + 1} / {media.length}
                            </span>
                            {title && (
                                <span className="hidden sm:block text-sm text-white/80 truncate max-w-md">
                                    {title}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5">
                            {!activeIsVideo && (
                                <>
                                    <button
                                        type="button"
                                        onClick={handleZoomOut}
                                        disabled={zoom <= 0.5}
                                        className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-35 transition-colors"
                                        title="Zoom out (-)"
                                        aria-label="Zoom out"
                                    >
                                        <ZoomOut size={18} />
                                    </button>
                                    <span className="hidden sm:inline text-xs font-medium text-white/75 w-11 text-center tabular-nums">
                                        {Math.round(zoom * 100)}%
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleZoomIn}
                                        disabled={zoom >= 3}
                                        className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-35 transition-colors"
                                        title="Zoom in (+)"
                                        aria-label="Zoom in"
                                    >
                                        <ZoomIn size={18} />
                                    </button>
                                    {zoom !== 1 && (
                                        <button
                                            type="button"
                                            onClick={handleResetZoom}
                                            className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                                            title="Reset zoom (0)"
                                            aria-label="Reset zoom"
                                        >
                                            <RotateCcw size={17} />
                                        </button>
                                    )}
                                    <div className="w-px h-5 bg-white/15 mx-1" />
                                </>
                            )}
                            <button
                                type="button"
                                onClick={handleDownload}
                                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                                title="Download media"
                                aria-label="Download media"
                            >
                                <Download size={18} />
                            </button>
                            <button
                                type="button"
                                onClick={closeLightbox}
                                className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                                title="Close (Esc)"
                                aria-label="Close lightbox"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>

                    {/* Main Stage */}
                    <div className="relative flex-1 flex items-center justify-center p-4 overflow-hidden min-h-0">
                        {media.length > 1 && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    showPrevious();
                                }}
                                className="absolute left-3 sm:left-6 z-10 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-colors"
                                aria-label="Previous media"
                            >
                                <ChevronLeft className="h-6 w-6" />
                            </button>
                        )}

                        <div
                            className="flex items-center justify-center max-h-full max-w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {activeIsVideo ? (
                                <video
                                    key={activeSource}
                                    controls
                                    autoPlay
                                    className="max-h-[75vh] max-w-[90vw] rounded-lg shadow-2xl"
                                >
                                    <source src={activeSource} />
                                </video>
                            ) : (
                                <img
                                    src={activeSource}
                                    alt={`${title} ${activeIndex + 1}`}
                                    onDoubleClick={() => setZoom((z) => (z === 1 ? 2 : 1))}
                                    style={{ transform: `scale(${zoom})` }}
                                    className="max-h-[75vh] max-w-[90vw] rounded-lg object-contain select-none transition-transform duration-200 cursor-zoom-in shadow-2xl"
                                />
                            )}
                        </div>

                        {media.length > 1 && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    showNext();
                                }}
                                className="absolute right-3 sm:right-6 z-10 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-colors"
                                aria-label="Next media"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                        )}
                    </div>

                    {/* Thumbnail Strip */}
                    {media.length > 1 && (
                        <div
                            className="flex items-center justify-center gap-2 px-4 py-3 border-t border-white/10 overflow-x-auto custom-scrollbar shrink-0"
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
                                        className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                                            isCurrent
                                                ? "border-indigo-400 scale-105 opacity-100"
                                                : "border-transparent opacity-55 hover:opacity-90"
                                        }`}
                                        aria-label={`View media ${idx + 1}`}
                                    >
                                        {isVideo(src) ? (
                                            <div className="w-full h-full bg-slate-800 flex items-center justify-center text-white">
                                                <Play size={16} className="fill-white" />
                                            </div>
                                        ) : (
                                            <img
                                                src={src}
                                                alt={`Thumbnail ${idx + 1}`}
                                                loading="lazy"
                                                decoding="async"
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </>
    );
};

export default PostMediaGallery;
