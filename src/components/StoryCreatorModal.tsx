import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Search, Send, Trash2, Type, X, Youtube } from "lucide-react";
import { toast } from "react-toastify";
import type { StoryResponse } from "../types/story";
import { storyService } from "../service/storyService";
import { getApiErrorMessage } from "../lib/apiError";
import { buildUploadConfig } from "../lib/axios";
import {
    ALLOWED_IMAGE_ACCEPT,
    MAX_STORY_IMAGE_SIZE_BYTES,
    optimizeStoryImage,
    validateImageFile,
} from "../lib/mediaOptimizer";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import {
    isYouTubeSearchConfigured,
    searchYouTubeMusic,
    type YouTubeVideo,
} from "../service/youtubeService";

interface StoryCreatorModalProps {
    onClose: () => void;
    onCreated: (story: StoryResponse) => void;
}

const BG_PRESETS = [
    "#1e293b",
    "#4f46e5",
    "#0f766e",
    "#be123c",
    "#7e22ce",
    "#b45309",
];

const MUSIC_PRESETS = ["Lofi", "Chill", "Khmer music", "Pop", "EDM", "Acoustic"];

const StoryCreatorModal: React.FC<StoryCreatorModalProps> = ({
    onClose,
    onCreated,
}) => {
    const [mode, setMode] = useState<"image" | "text">("image");
    const [caption, setCaption] = useState("");
    const [bgColor, setBgColor] = useState(BG_PRESETS[0]);
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [youtubeQuery, setYoutubeQuery] = useState("");
    const debouncedYoutubeQuery = useDebouncedValue(youtubeQuery.trim(), 500);
    const [youtubeResults, setYoutubeResults] = useState<YouTubeVideo[]>([]);
    const [youtubeSearching, setYoutubeSearching] = useState(false);
    const [youtubeError, setYoutubeError] = useState("");
    const [selectedVideo, setSelectedVideo] = useState<YouTubeVideo | null>(null);
    const [saving, setSaving] = useState(false);
    const [isOptimizing, setIsOptimizing] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    useEffect(() => {
        const query = debouncedYoutubeQuery;
        if (query.length < 2) {
            setYoutubeResults([]);
            setYoutubeSearching(false);
            setYoutubeError("");
            return;
        }
        if (!isYouTubeSearchConfigured()) {
            setYoutubeResults([]);
            setYoutubeSearching(false);
            setYoutubeError(
                "YouTube search is not configured. Add VITE_YOUTUBE_API_KEY to enable it.",
            );
            return;
        }

        const controller = new AbortController();
        let active = true;
        setYoutubeSearching(true);
        setYoutubeError("");

        searchYouTubeMusic(query, controller.signal)
            .then((results) => {
                if (!active) return;
                setYoutubeResults(results);
                if (results.length === 0) {
                    setYoutubeError("No playable music videos found for that search.");
                }
            })
            .catch((error: unknown) => {
                if (!active) return;
                if (error instanceof DOMException && error.name === "AbortError") return;
                setYoutubeResults([]);
                setYoutubeError(
                    error instanceof Error ? error.message : "Unable to search YouTube right now.",
                );
            })
            .finally(() => {
                if (active) setYoutubeSearching(false);
            });

        return () => {
            active = false;
            controller.abort();
        };
    }, [debouncedYoutubeQuery]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !saving) onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [onClose, saving]);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = e.target.files?.[0];
        e.target.value = "";
        if (!picked) return;
        const imageError = validateImageFile(picked, { label: "Story image" });
        if (imageError) {
            toast.error(imageError);
            return;
        }

        setIsOptimizing(true);
        try {
            const optimized = await optimizeStoryImage(picked);
            if (optimized.size > MAX_STORY_IMAGE_SIZE_BYTES) {
                toast.error("Story image must be 10 MB or smaller.");
                return;
            }
            if (previewUrl) URL.revokeObjectURL(previewUrl);
            setFile(optimized);
            setPreviewUrl(URL.createObjectURL(optimized));
            setMode("image");
        } catch {
            toast.error("Could not process that image. Please try another one.");
        } finally {
            setIsOptimizing(false);
        }
    };

    const clearImage = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setFile(null);
    };

    const canSubmit =
        !saving &&
        !isOptimizing &&
        (mode === "image" ? Boolean(file) : Boolean(caption.trim()));

    const handlePublish = async () => {
        if (!canSubmit) return;
        try {
            setSaving(true);
            setUploadProgress(0);
            const form = new FormData();
            form.append("type", mode);
            if (caption.trim()) form.append("caption", caption.trim());
            if (mode === "image" && file) {
                form.append("file", file);
            } else if (mode === "text") {
                form.append("bgColor", bgColor);
            }
            if (selectedVideo) form.append("youtubeVideoId", selectedVideo.id);

            const response = await storyService.create(
                form,
                buildUploadConfig({ onProgress: setUploadProgress }),
            );
            if (!response.success || !response.data) {
                throw new Error(response.message || "Failed to post story");
            }
            toast.success("Story posted");
            onCreated(response.data);
            onClose();
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to post story"));
        } finally {
            setSaving(false);
            setUploadProgress(0);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Create story"
        >
            <div className="absolute inset-0" onClick={() => !saving && onClose()} />

            <div className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92dvh]">
                {/* Header */}
                <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Add to story
                    </h2>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onClose}
                        className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Mode Switch */}
                <div className="px-5 pt-4 flex gap-2">
                    <button
                        type="button"
                        onClick={() => setMode("image")}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                            mode === "image"
                                ? "bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                        }`}
                    >
                        <ImagePlus size={14} />
                        Photo
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode("text")}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                            mode === "text"
                                ? "bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600"
                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                        }`}
                    >
                        <Type size={14} />
                        Text
                    </button>
                </div>

                {/* Preview Canvas */}
                <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept={ALLOWED_IMAGE_ACCEPT}
                        onChange={handleFileSelect}
                        hidden
                    />

                    {mode === "image" ? (
                        <div className="space-y-3">
                            {previewUrl ? (
                                <div className="relative aspect-[9/12] max-h-72 mx-auto rounded-2xl overflow-hidden bg-slate-900">
                                    <img
                                        src={previewUrl}
                                        alt="Story preview"
                                        className="w-full h-full object-cover"
                                    />
                                    <button
                                        type="button"
                                        onClick={clearImage}
                                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80"
                                        aria-label="Remove image"
                                    >
                                        <X size={14} />
                                    </button>
                                    {caption && (
                                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 to-transparent">
                                            <p className="text-white text-sm text-center font-medium">
                                                {caption}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    disabled={isOptimizing || saving}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full aspect-[9/10] max-h-64 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 bg-slate-50 dark:bg-slate-800/50 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 transition-colors disabled:opacity-60"
                                >
                                    {isOptimizing ? (
                                        <Loader2 size={28} className="animate-spin text-indigo-500" />
                                    ) : (
                                        <ImagePlus size={28} className="text-slate-400" />
                                    )}
                                    <span className="text-sm font-medium">
                                        {isOptimizing ? "Optimizing photo..." : "Choose a photo"}
                                    </span>
                                    <span className="text-xs text-slate-400">Uploaded to server</span>
                                </button>
                            )}

                            <input
                                type="text"
                                value={caption}
                                onChange={(e) => setCaption(e.target.value)}
                                maxLength={250}
                                placeholder="Add a caption (optional)"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-400"
                            />
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div
                                className="aspect-[9/11] max-h-72 mx-auto rounded-2xl p-6 flex items-center justify-center transition-colors"
                                style={{ backgroundColor: bgColor }}
                            >
                                <textarea
                                    value={caption}
                                    onChange={(e) => setCaption(e.target.value)}
                                    maxLength={280}
                                    placeholder="Type your story..."
                                    rows={4}
                                    autoFocus
                                    className="w-full bg-transparent text-white placeholder:text-white/60 text-center text-xl font-semibold resize-none outline-none leading-snug"
                                />
                            </div>

                            <div className="flex items-center justify-center gap-2.5">
                                {BG_PRESETS.map((color) => (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={() => setBgColor(color)}
                                        style={{ backgroundColor: color }}
                                        className={`w-7 h-7 rounded-full transition-transform ${
                                            bgColor === color
                                                ? "ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-110"
                                                : "hover:scale-105"
                                        }`}
                                        aria-label={`Select color ${color}`}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Optional background audio from YouTube */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                                <Youtube size={16} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                    Background audio
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Browse music from YouTube
                                </p>
                            </div>
                        </div>

                        {selectedVideo ? (
                            <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900">
                                <img
                                    src={selectedVideo.thumbnail}
                                    alt={selectedVideo.title}
                                    className="w-full aspect-video object-cover opacity-80"
                                />
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => setSelectedVideo(null)}
                                    className="absolute top-2 right-2 p-1.5 rounded-full bg-black/65 text-white hover:bg-black/85 transition-colors disabled:opacity-50"
                                    aria-label="Remove background audio"
                                >
                                    <Trash2 size={13} />
                                </button>
                                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 to-transparent">
                                    <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                                        {selectedVideo.title}
                                    </p>
                                    <p className="text-[11px] text-white/70 truncate mt-0.5">
                                        {selectedVideo.channelTitle} · YouTube
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                <div className="relative">
                                    <Search
                                        size={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="text"
                                        value={youtubeQuery}
                                        onChange={(e) => setYoutubeQuery(e.target.value)}
                                        maxLength={120}
                                        placeholder="Search songs, artists, or moods..."
                                        disabled={saving}
                                        className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60"
                                    />
                                    {youtubeSearching && (
                                        <Loader2
                                            size={14}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-500 animate-spin"
                                        />
                                    )}
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    {MUSIC_PRESETS.map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            disabled={saving}
                                            onClick={() => setYoutubeQuery(preset)}
                                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors disabled:opacity-50"
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>

                                {youtubeError && (
                                    <p className="text-[11px] text-rose-500 leading-relaxed">
                                        {youtubeError}
                                    </p>
                                )}

                                {youtubeResults.length > 0 && (
                                    <ul className="max-h-56 overflow-y-auto custom-scrollbar rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                                        {youtubeResults.map((video) => (
                                            <li key={video.id}>
                                                <button
                                                    type="button"
                                                    disabled={saving}
                                                    onClick={() => {
                                                        setSelectedVideo(video);
                                                        setYoutubeResults([]);
                                                        setYoutubeQuery("");
                                                        setYoutubeError("");
                                                    }}
                                                    className="w-full flex items-center gap-2.5 p-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors disabled:opacity-50"
                                                >
                                                    <img
                                                        src={video.thumbnail}
                                                        alt=""
                                                        loading="lazy"
                                                        className="w-16 h-11 rounded-lg object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
                                                    />
                                                    <span className="min-w-0 flex-1">
                                                        <span className="block text-xs font-medium text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                                                            {video.title}
                                                        </span>
                                                        <span className="block text-[11px] text-slate-400 truncate mt-0.5">
                                                            {video.channelTitle}
                                                        </span>
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}

                                {!youtubeQuery.trim() && !youtubeError && (
                                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                        Search YouTube or pick a mood to find background music.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="relative px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    {saving && (
                        <div className="absolute inset-x-0 top-0 h-1 bg-slate-200 dark:bg-slate-700 overflow-hidden">
                            <div
                                className="h-full bg-indigo-600 transition-[width] duration-200"
                                style={{ width: `${Math.max(uploadProgress, 5)}%` }}
                            />
                        </div>
                    )}
                    <span className="text-xs text-slate-400">Expires in 24 hours</span>
                    <button
                        type="button"
                        disabled={!canSubmit}
                        onClick={handlePublish}
                        className="btn px-5 py-2 text-sm gap-1.5"
                    >
                        {saving ? (
                            <>
                                <Loader2 size={15} className="animate-spin" />
                                {uploadProgress > 0 ? `Uploading ${uploadProgress}%` : "Posting..."}
                            </>
                        ) : (
                            <>
                                Share story
                                <Send size={14} />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StoryCreatorModal;
