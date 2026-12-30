import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import type { PostRequest } from "../types/post";
import {
    AlertCircle,
    Film,
    Globe,
    ImagePlus,
    Loader2,
    Send,
    Trash2,
    UploadCloud,
    X,
} from "lucide-react";
import { AppContextProvider } from "../context/appContext";
import FileDropzone from "./FileDropzone";
import { useClickOutside } from "../hooks/useClickOutside";
import { toast } from "react-toastify";
import { postService } from "../service/PostService";
import { buildUploadConfig } from "../lib/axios";
import { getApiErrorMessage } from "../lib/apiError";
import {
    LARGE_VIDEO_WARNING_BYTES,
    MAX_POST_IMAGE_SIZE_BYTES,
    MAX_POST_TOTAL_SIZE_BYTES,
    optimizePostImage,
    validateImageFile,
    validateVideoFile,
} from "../lib/mediaOptimizer";

interface PostModelProps {
    onPostCreated?: () => void;
}

const MAX_TITLE = 120;
const MAX_CONTENT = 2000;
const MAX_FILES = 10;

const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const PostModelPost: React.FC<PostModelProps> = ({ onPostCreated }) => {
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const setIsPostModelOpen = context?.setIsPostModelOpen;

    const [data, setData] = useState<PostRequest>({
        title: "",
        content: "",
    });
    const [titleTouched, setTitleTouched] = useState(false);
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [files, setFiles] = useState<File[]>([]);
    const [showDropzone, setShowDropzone] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isOptimizing, setIsOptimizing] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    const modelRef = useRef<HTMLDivElement>(null!);
    const titleInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const previews = useMemo(
        () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
        [files]
    );

    useEffect(() => {
        return () => previews.forEach(({ url }) => URL.revokeObjectURL(url));
    }, [previews]);

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !isLoading) {
                setIsPostModelOpen?.(false);
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [isLoading, setIsPostModelOpen]);

    const handleFilesUpload = async (newFiles: File[]) => {
        const remaining = MAX_FILES - files.length;
        if (remaining <= 0) {
            toast.info(`Maximum ${MAX_FILES} files per post.`);
            return;
        }
        const accepted = newFiles.slice(0, remaining);
        if (newFiles.length > remaining) {
            toast.info(
                `Only added ${remaining} file${remaining > 1 ? "s" : ""} (limit: ${MAX_FILES}).`
            );
        }

        const validFiles: File[] = [];
        for (const file of accepted) {
            if (file.type.startsWith("image/")) {
                const imageError = validateImageFile(file);
                if (imageError) {
                    toast.error(imageError);
                    continue;
                }
            } else if (file.type.startsWith("video/")) {
                const videoError = validateVideoFile(file);
                if (videoError) {
                    toast.error(videoError);
                    continue;
                }
                if (file.size > LARGE_VIDEO_WARNING_BYTES) {
                    toast.info(`${file.name} is large — uploading may take a moment.`);
                }
            } else {
                toast.error("Please choose an image or video file.");
                continue;
            }
            validFiles.push(file);
        }
        if (validFiles.length === 0) return;

        setIsOptimizing(true);
        try {
            const optimizedCandidates = await Promise.all(
                validFiles.map((file) =>
                    file.type.startsWith("image/")
                        ? optimizePostImage(file)
                        : Promise.resolve(file),
                ),
            );
            const optimized = optimizedCandidates.filter((file) => {
                if (file.type.startsWith("image/") && file.size > MAX_POST_IMAGE_SIZE_BYTES) {
                    toast.error(`${file.name} is still larger than 10 MB after optimization.`);
                    return false;
                }
                return true;
            });
            if (optimized.length === 0) return;

            const currentTotalBytes = files.reduce((sum, file) => sum + file.size, 0);
            const addedTotalBytes = optimized.reduce((sum, file) => sum + file.size, 0);
            if (currentTotalBytes + addedTotalBytes > MAX_POST_TOTAL_SIZE_BYTES) {
                toast.error("Total upload size for a post must be 100 MB or smaller.");
                return;
            }

            setFiles((current) => [...current, ...optimized].slice(0, MAX_FILES));
        } finally {
            setIsOptimizing(false);
            setShowDropzone(false);
        }
    };

    const handleNativeFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length > 0) handleFilesUpload(picked);
        e.target.value = "";
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setData((prev) => ({ ...prev, [name]: value }));
    };

    const removeFile = (index: number) => {
        setFiles((current) => current.filter((_, i) => i !== index));
    };

    const clearAllFiles = () => setFiles([]);

    const trimmedTitle = data.title.trim();
    const isTitleMissing = trimmedTitle.length === 0;
    const showTitleError = (titleTouched || submitAttempted) && isTitleMissing;
    const canSubmit = !isTitleMissing && !isLoading && !isOptimizing;

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault();
        setSubmitAttempted(true);

        if (isTitleMissing) {
            titleInputRef.current?.focus();
            toast.error("Please enter a post title.");
            return;
        }
        if (isLoading || isOptimizing) return;

        setIsLoading(true);
        setUploadProgress(0);
        const form = new FormData();
        form.append("title", trimmedTitle);
        form.append("content", data.content.trim());
        files.forEach((file) => form.append("files", file));

        try {
            const response = await postService.create(
                form,
                buildUploadConfig({ onProgress: setUploadProgress }),
            );
            if (response.success) {
                setIsPostModelOpen?.(false);
                toast.success("Post published!");
                onPostCreated?.();
            }
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err, "Failed to publish post."));
        } finally {
            setIsLoading(false);
            setUploadProgress(0);
        }
    };

    const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            handleSubmit();
        }
    };

    useClickOutside(modelRef, () => {
        if (!isLoading) setIsPostModelOpen?.(false);
    });

    const totalSize = files.reduce((acc, f) => acc + f.size, 0);

    return (
        <section
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-post-title"
        >
            <div
                ref={modelRef}
                className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88vh]"
            >
                {/* Header */}
                <div className="px-6 py-4 flex justify-between items-center border-b border-slate-100 dark:border-slate-800 shrink-0">
                    <div>
                        <h2
                            id="create-post-title"
                            className="text-base font-bold text-slate-900 dark:text-white leading-tight"
                        >
                            Create Post
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Share an update, photo, or video with your community
                        </p>
                    </div>
                    <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => setIsPostModelOpen?.(false)}
                        className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors disabled:opacity-50"
                        aria-label="Close modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 overflow-hidden">
                    <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
                        {/* Author Row */}
                        <div className="flex items-center gap-3">
                            {userProfile?.profile ? (
                                <img
                                    src={userProfile.profile}
                                    alt={userProfile.username}
                                    className="w-11 h-11 rounded-full object-cover ring-2 ring-indigo-100 dark:ring-indigo-900/70 shrink-0"
                                />
                            ) : (
                                <div className="w-11 h-11 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-semibold text-sm shrink-0">
                                    {userProfile?.username?.[0]?.toUpperCase() || "U"}
                                </div>
                            )}
                            <div className="min-w-0 leading-tight">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {userProfile?.username || "You"}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                    {userProfile?.nickname && (
                                        <span className="text-xs text-slate-400 truncate">
                                            {userProfile.nickname}
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                        <Globe size={10} />
                                        Public
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Title (Required) */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label
                                    htmlFor="post-title-input"
                                    className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                                >
                                    Title <span className="text-rose-500">*</span>
                                </label>
                                <span
                                    className={`text-[11px] tabular-nums ${
                                        data.title.length > MAX_TITLE - 20
                                            ? "text-amber-500 font-medium"
                                            : "text-slate-400"
                                    }`}
                                >
                                    {data.title.length}/{MAX_TITLE}
                                </span>
                            </div>
                            <input
                                ref={titleInputRef}
                                id="post-title-input"
                                type="text"
                                name="title"
                                value={data.title}
                                maxLength={MAX_TITLE}
                                onChange={handleChange}
                                onBlur={() => setTitleTouched(true)}
                                placeholder="Give your post a clear title..."
                                required
                                aria-required="true"
                                aria-invalid={showTitleError}
                                aria-describedby={showTitleError ? "post-title-error" : undefined}
                                autoFocus
                                className={`w-full px-4 py-2.5 text-base font-semibold placeholder:text-slate-400 placeholder:font-normal border rounded-xl bg-slate-50/70 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 outline-none text-slate-900 dark:text-white transition-all focus:ring-4 ${
                                    showTitleError
                                        ? "border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-500/10"
                                        : "border-slate-200 dark:border-slate-700 focus:border-indigo-400 focus:ring-indigo-500/10"
                                }`}
                            />
                            {showTitleError && (
                                <p
                                    id="post-title-error"
                                    className="flex items-center gap-1.5 text-xs font-medium text-rose-500 mt-1.5"
                                >
                                    <AlertCircle size={13} />
                                    Title is required to publish your post.
                                </p>
                            )}
                        </div>

                        {/* Content */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label
                                    htmlFor="post-content-input"
                                    className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                                >
                                    Content <span className="text-slate-400 font-normal normal-case">(optional)</span>
                                </label>
                                <span
                                    className={`text-[11px] tabular-nums ${
                                        data.content.length > MAX_CONTENT - 100
                                            ? "text-amber-500 font-medium"
                                            : "text-slate-400"
                                    }`}
                                >
                                    {data.content.length}/{MAX_CONTENT}
                                </span>
                            </div>
                            <textarea
                                id="post-content-input"
                                name="content"
                                value={data.content}
                                maxLength={MAX_CONTENT}
                                onChange={handleChange}
                                onKeyDown={handleEditorKeyDown}
                                placeholder="What's on your mind? Write more details here..."
                                rows={5}
                                className="w-full px-4 py-3 resize-none text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/70 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                            />
                            <p className="text-[11px] text-slate-400 mt-1.5">
                                Tip: Press{" "}
                                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-medium">
                                    Ctrl
                                </kbd>
                                +
                                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-medium">
                                    Enter
                                </kbd>{" "}
                                to publish
                            </p>
                        </div>

                        {/* Attached Media Previews */}
                        {previews.length > 0 && (
                            <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        Attachments ({files.length}/{MAX_FILES}) ·{" "}
                                        <span className="font-normal text-slate-400">
                                            {formatFileSize(totalSize)}
                                        </span>
                                        {isOptimizing && (
                                            <span className="ml-2 font-normal text-indigo-500">
                                                Optimizing…
                                            </span>
                                        )}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={clearAllFiles}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-600 transition-colors"
                                    >
                                        <Trash2 size={13} />
                                        Clear all
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                    {previews.map(({ file, url }, index) => {
                                        const isVideo = file.type.startsWith("video/");
                                        return (
                                            <div
                                                key={url}
                                                className="relative aspect-square overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 group"
                                                title={`${file.name} (${formatFileSize(file.size)})`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => removeFile(index)}
                                                    className="absolute top-1.5 right-1.5 z-10 rounded-full bg-slate-900/75 p-1 text-white transition-colors hover:bg-rose-600"
                                                    aria-label={`Remove ${file.name}`}
                                                >
                                                    <X size={13} />
                                                </button>
                                                {isVideo && (
                                                    <span className="absolute bottom-1.5 left-1.5 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-medium">
                                                        <Film size={10} />
                                                        Video
                                                    </span>
                                                )}
                                                {isVideo ? (
                                                    <video
                                                        className="h-full w-full object-cover bg-black"
                                                        src={url}
                                                        muted
                                                    />
                                                ) : (
                                                    <img
                                                        className="h-full w-full object-cover"
                                                        src={url}
                                                        alt={file.name}
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Drag & Drop Zone */}
                        {showDropzone && (
                            <div className="relative border-2 border-dashed border-indigo-200 dark:border-indigo-900/60 rounded-xl bg-indigo-50/20 dark:bg-indigo-950/10 hover:border-indigo-400 transition-colors">
                                <button
                                    type="button"
                                    onClick={() => setShowDropzone(false)}
                                    className="absolute top-2.5 right-2.5 z-10 p-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 shadow-sm"
                                    aria-label="Hide dropzone"
                                >
                                    <X size={13} />
                                </button>
                                <FileDropzone sendFiles={handleFilesUpload} isMinimal={true} />
                            </div>
                        )}
                    </div>

                    {/* Footer Toolbar */}
                    <div className="relative px-6 py-4 bg-slate-50/90 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                        {isLoading && (
                            <div className="absolute inset-x-0 top-0 h-1 bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                <div
                                    className="h-full bg-indigo-600 transition-[width] duration-200"
                                    style={{ width: `${Math.max(uploadProgress, 5)}%` }}
                                />
                            </div>
                        )}
                        <div className="flex items-center gap-2">
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept="image/*,video/*"
                                onChange={handleNativeFilePick}
                                hidden
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={files.length >= MAX_FILES || isOptimizing || isLoading}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors disabled:opacity-45"
                            >
                                <ImagePlus size={15} className="text-emerald-500" />
                                <span>Add Media</span>
                                {files.length > 0 && (
                                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold">
                                        {files.length}
                                    </span>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowDropzone((prev) => !prev)}
                                disabled={isOptimizing || isLoading}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors disabled:opacity-45 ${
                                    showDropzone
                                        ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300"
                                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/60"
                                }`}
                            >
                                <UploadCloud size={15} />
                                <span className="hidden sm:inline">Dropzone</span>
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setIsPostModelOpen?.(false)}
                                disabled={isLoading}
                                className="btn-secondary rounded-xl px-4 py-2 text-sm hidden sm:inline-flex"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={!canSubmit}
                                className="btn rounded-xl px-5 py-2 text-sm font-semibold gap-2 shrink-0"
                            >
                                {isOptimizing ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        <span>Optimizing...</span>
                                    </>
                                ) : isLoading ? (
                                    <>
                                        <Loader2 size={15} className="animate-spin" />
                                        <span>
                                            {uploadProgress > 0
                                                ? `Uploading ${uploadProgress}%`
                                                : "Publishing..."}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <span>Publish</span>
                                        <Send size={14} />
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </section>
    );
};

export default PostModelPost;
