import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    ChevronLeft,
    ChevronRight,
    Music2,
    Pause,
    Play,
    Trash2,
    Volume2,
    X,
} from "lucide-react";
import { toast } from "react-toastify";
import type { StoryGroup } from "../types/story";
import VerifiedBadge from "./VerifiedBadge";
import YouTubeAudioPlayer from "./YouTubeAudioPlayer";
import { getDisplayName } from "../lib/format";

interface StoryViewerModalProps {
    groups: StoryGroup[];
    initialGroupIndex: number;
    onClose: () => void;
    onViewStory: (storyId: string) => void;
    onDeleteStory?: (storyId: string) => void;
}

const STORY_DURATION_MS = 5000;
const TICK_MS = 50;

const formatTimeAgo = (ts: number) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
};

const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
    groups,
    initialGroupIndex,
    onClose,
    onViewStory,
    onDeleteStory,
}) => {
    const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
    const [itemIndex, setItemIndex] = useState(0);
    const [progress, setProgress] = useState(0);
    const [paused, setPaused] = useState(false);
    const [blockedAudioStoryId, setBlockedAudioStoryId] = useState<string | null>(null);
    const [blockedYoutubeStoryId, setBlockedYoutubeStoryId] = useState<string | null>(null);
    const [youtubeRetryToken, setYoutubeRetryToken] = useState(0);

    const audioRef = useRef<HTMLAudioElement>(null);
    const group = groups[groupIndex];
    const item = group?.items[itemIndex];
    const hasAudio = Boolean(item?.audioUrl || item?.youtubeVideoId);
    const audioBlocked =
        (Boolean(item?.audioUrl) && blockedAudioStoryId === item?.id) ||
        (Boolean(item?.youtubeVideoId) && blockedYoutubeStoryId === item?.id);

    const goNext = useCallback(() => {
        if (!group) return;
        if (itemIndex < group.items.length - 1) {
            setItemIndex((i) => i + 1);
            setProgress(0);
        } else if (groupIndex < groups.length - 1) {
            setGroupIndex((g) => g + 1);
            setItemIndex(0);
            setProgress(0);
        } else {
            onClose();
        }
    }, [group, groupIndex, groups.length, itemIndex, onClose]);

    const goPrev = useCallback(() => {
        if (itemIndex > 0) {
            setItemIndex((i) => i - 1);
            setProgress(0);
        } else if (groupIndex > 0) {
            const prevGroup = groups[groupIndex - 1];
            setGroupIndex((g) => g - 1);
            setItemIndex(Math.max(0, prevGroup.items.length - 1));
            setProgress(0);
        } else {
            setProgress(0);
        }
    }, [groupIndex, groups, itemIndex]);

    useEffect(() => {
        if (item?.id) onViewStory(item.id);
    }, [item?.id, onViewStory]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (!item?.audioUrl) {
            audio.pause();
            return;
        }
        if (paused) {
            audio.pause();
            return;
        }

        const storyId = item.id;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    setBlockedAudioStoryId((current) => (current === storyId ? null : current));
                })
                .catch((error: unknown) => {
                    if (error instanceof DOMException && error.name === "AbortError") return;
                    setBlockedAudioStoryId(storyId);
                });
        }

        return () => {
            audio.pause();
        };
    }, [item?.id, item?.audioUrl, paused]);

    useEffect(() => {
        if (paused || !item) return;
        const step = (TICK_MS / STORY_DURATION_MS) * 100;
        const timer = window.setInterval(() => {
            setProgress((prev) => {
                if (prev + step >= 100) {
                    goNext();
                    return 0;
                }
                return prev + step;
            });
        }, TICK_MS);
        return () => window.clearInterval(timer);
    }, [paused, item, goNext]);

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
            if (e.key === "ArrowRight") goNext();
            if (e.key === "ArrowLeft") goPrev();
            if (e.key === " ") {
                e.preventDefault();
                setPaused((p) => !p);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKey);
        };
    }, [goNext, goPrev, onClose]);

    if (!group || !item) return null;

    const canDelete = Boolean(item.isOwn && onDeleteStory);
    const authorDisplayName = getDisplayName({ username: group.authorName, nickname: group.authorNickname });
    const authorHandle = group.authorNickname ? `@${group.authorNickname.replace(/^@/, "")}` : null;

    const handleEnableAudio = async () => {
        if (item?.youtubeVideoId) {
            setYoutubeRetryToken((current) => current + 1);
            return;
        }
        const audio = audioRef.current;
        if (!audio || !item?.audioUrl) return;
        try {
            await audio.play();
            setBlockedAudioStoryId((current) => (current === item.id ? null : current));
        } catch {
            toast.error("Unable to play background audio.");
        }
    };

    return createPortal(
        <div
            className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/95 p-0 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Story viewer"
        >
            {/* Desktop prev/next outside card */}
            <button
                type="button"
                onClick={goPrev}
                className="hidden sm:flex absolute left-6 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Previous story"
            >
                <ChevronLeft size={22} />
            </button>

            {/* Story Frame */}
            <div
                className="relative h-full w-full select-none overflow-hidden bg-slate-900 sm:h-[700px] sm:max-h-[90vh] sm:w-[400px] sm:rounded-xl"
                style={item.type === "text" ? { backgroundColor: item.bgColor || "#1e293b" } : undefined}
                onMouseDown={() => setPaused(true)}
                onMouseUp={() => setPaused(false)}
                onMouseLeave={() => setPaused(false)}
            >
                {item.audioUrl && (
                    <audio
                        key={item.id}
                        ref={audioRef}
                        src={item.audioUrl}
                        loop
                        playsInline
                        preload="auto"
                        aria-hidden="true"
                        className="hidden"
                    />
                )}
                {item.youtubeVideoId && (
                    <YouTubeAudioPlayer
                        key={`yt-${item.id}`}
                        videoId={item.youtubeVideoId}
                        paused={paused}
                        retryToken={youtubeRetryToken}
                        onBlockedChange={(blocked) => {
                            setBlockedYoutubeStoryId(blocked ? item.id : null);
                            if (!blocked) setBlockedAudioStoryId(null);
                        }}
                    />
                )}

                {/* Media / Text Content */}
                {item.type === "image" && item.mediaUrl ? (
                    <img
                        src={item.mediaUrl}
                        alt={item.caption || authorDisplayName}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center p-8">
                        <p className="text-white text-2xl font-semibold text-center leading-normal break-words">
                            {item.caption}
                        </p>
                    </div>
                )}

                {/* Top gradient scrim */}
                <div className="absolute inset-x-0 top-0 h-28 bg-black/40 pointer-events-none" />

                {/* Progress Bars */}
                <div className="absolute top-3 inset-x-3 flex gap-1 z-20">
                    {group.items.map((s, idx) => {
                        const width =
                            idx < itemIndex ? 100 : idx === itemIndex ? progress : 0;
                        return (
                            <div
                                key={s.id}
                                className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
                            >
                                <div
                                    className="h-full bg-white rounded-full transition-[width] duration-75 linear"
                                    style={{ width: `${width}%` }}
                                />
                            </div>
                        );
                    })}
                </div>

                {/* Author Header */}
                <div className="absolute top-7 inset-x-3 z-20 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-white/60 bg-slate-700 shrink-0 flex items-center justify-center text-white text-xs font-bold">
                            {group.authorAvatar ? (
                                <img
                                    src={group.authorAvatar}
                                    alt={authorDisplayName}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                authorDisplayName[0]?.toUpperCase() || "U"
                            )}
                        </div>
                        <div className="leading-normal min-w-0">
                            <p className="text-white text-sm font-semibold truncate flex items-center gap-1">
                                <span className="truncate">{authorDisplayName}</span>
                                {group.authorVerified && <VerifiedBadge size="xs" />}
                            </p>
                            <p className="text-white/75 text-xs flex items-center gap-1">
                                <span>{authorHandle ? `${authorHandle} · ` : ""}{formatTimeAgo(item.createdAt)}</span>
                                {hasAudio && (
                                    <span
                                        className="inline-flex items-center gap-0.5"
                                        title={
                                            item.youtubeVideoId
                                                ? "Background audio from YouTube"
                                                : "Background audio"
                                        }
                                    >
                                        <Music2 size={10} />
                                        <span className="sr-only">
                                            {item.youtubeVideoId
                                                ? "Background audio from YouTube"
                                                : "Background audio"}
                                        </span>
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>

                    <div
                        className="flex items-center gap-1"
                        onMouseDown={(e) => e.stopPropagation()}
                        onMouseUp={(e) => e.stopPropagation()}
                    >
                        {audioBlocked && (
                            <button
                                type="button"
                                onClick={() => void handleEnableAudio()}
                                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-1 text-xs font-medium text-white hover:bg-white/30 transition-colors"
                                aria-label="Play background audio"
                                title="Tap to play background audio"
                            >
                                <Volume2 size={13} />
                                <span>Sound</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setPaused((p) => !p)}
                            className="p-2 rounded-full text-white/90 hover:bg-white/15 transition-colors"
                            aria-label={paused ? "Resume" : "Pause"}
                        >
                            {paused ? <Play size={16} /> : <Pause size={16} />}
                        </button>
                        {canDelete && (
                            <button
                                type="button"
                                onClick={() => {
                                    onDeleteStory?.(item.id);
                                    if (group.items.length === 1) {
                                        onClose();
                                    } else {
                                        goNext();
                                    }
                                }}
                                className="p-2 rounded-full text-white/90 hover:bg-rose-500/80 transition-colors"
                                aria-label="Delete story"
                            >
                                <Trash2 size={16} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-2 rounded-full text-white/90 hover:bg-white/15 transition-colors"
                            aria-label="Close viewer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Invisible Tap Zones */}
                <button
                    type="button"
                    onClick={goPrev}
                    className="absolute left-0 top-20 bottom-20 w-1/3 z-10 cursor-pointer"
                    aria-label="Previous"
                />
                <button
                    type="button"
                    onClick={goNext}
                    className="absolute right-0 top-20 bottom-20 w-1/3 z-10 cursor-pointer"
                    aria-label="Next"
                />

                {/* Bottom Caption for Image Stories */}
                {item.type === "image" && item.caption && (
                    <div className="absolute inset-x-0 bottom-0 p-5 pt-12 bg-black/60 z-20 pointer-events-none">
                        <p className="text-white text-sm text-center leading-relaxed">
                            {item.caption}
                        </p>
                    </div>
                )}
            </div>

            <button
                type="button"
                onClick={goNext}
                className="hidden sm:flex absolute right-6 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                aria-label="Next story"
            >
                <ChevronRight size={22} />
            </button>
        </div>,
        document.body
    );
};

export default StoryViewerModal;
