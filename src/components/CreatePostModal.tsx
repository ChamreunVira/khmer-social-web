import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import type {
    ClipboardEvent as ReactClipboardEvent,
    DragEvent as ReactDragEvent,
    FormEvent,
} from "react";
import {
    AlertCircle,
    Globe,
    ImagePlus,
    Loader2,
    Play,
    TriangleAlert,
    UploadCloud,
    X,
} from "lucide-react";
import { toast } from "react-toastify";
import type { PostRequest } from "../types/post";
import { useAppContext } from "../context/appContext";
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
import { getDisplayName } from "../lib/format";
import Avatar from "./Avatar";

interface CreatePostModalProps {
    onPostCreated?: () => void;
}

interface PreviewFile {
    file: File;
    url: string;
}

const MAX_TITLE = 120;
const MAX_CONTENT = 2000;
const MAX_FILES = 10;
const TITLE_COUNTER_THRESHOLD = Math.floor(MAX_TITLE * 0.9);
const CONTENT_COUNTER_THRESHOLD = Math.floor(MAX_CONTENT * 0.9);

const FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "textarea:not([disabled])",
    'input:not([disabled]):not([type="hidden"])',
    "select:not([disabled])",
    '[tabindex]:not([tabindex="-1"])',
].join(",");

const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getMediaFilesFromClipboard = (clipboardData: DataTransfer): File[] => {
    const files: File[] = [];

    Array.from(clipboardData.items).forEach((item) => {
        if (item.kind !== "file") return;
        if (!item.type.startsWith("image/") && !item.type.startsWith("video/")) return;
        const file = item.getAsFile();
        if (file) files.push(file);
    });

    if (files.length === 0) {
        Array.from(clipboardData.files).forEach((file) => {
            if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
                files.push(file);
            }
        });
    }

    return files;
};

const hasDraggedFiles = (dataTransfer: DataTransfer | null): boolean =>
    Boolean(dataTransfer && Array.from(dataTransfer.types || []).includes("Files"));

interface MediaPreviewTileProps {
    preview: PreviewFile;
    index: number;
    isUploading: boolean;
    uploadProgress: number;
    disabled: boolean;
    onRemove: (index: number) => void;
}

const MediaPreviewTile = ({
    preview,
    index,
    isUploading,
    uploadProgress,
    disabled,
    onRemove,
}: MediaPreviewTileProps) => {
    const { file, url } = preview;
    const isVideo = file.type.startsWith("video/");
    const fileLabel = file.name || "media";

    return (
        <div
            className="relative aspect-square overflow-hidden rounded-lg bg-subtle"
            title={`${fileLabel} (${formatFileSize(file.size)})`}
        >
            {isVideo ? (
                <video
                    src={url}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                />
            ) : (
                <img
                    src={url}
                    alt={fileLabel}
                    className="h-full w-full object-cover"
                />
            )}

            {isVideo && !isUploading && (
                <span
                    className="absolute bottom-2 left-2 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-950/70 text-white"
                    aria-hidden="true"
                >
                    <Play size={11} className="ml-0.5 fill-current" />
                </span>
            )}

            <button
                type="button"
                onClick={() => onRemove(index)}
                disabled={disabled}
                className="absolute right-0 top-0 z-20 flex h-11 w-11 items-center justify-center text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8"
                aria-label={`Remove ${fileLabel}`}
                title={`Remove ${fileLabel}`}
            >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/65 transition-colors hover:bg-rose-600">
                    <X size={14} />
                </span>
            </button>

            {isUploading && (
                <div
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 bg-slate-950/65 px-2 text-white"
                    aria-hidden="true"
                >
                    <Loader2 size={18} className="animate-spin" />
                    <span className="text-xs font-medium tabular-nums">
                        {uploadProgress > 0 ? `${uploadProgress}%` : "Uploading"}
                    </span>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/30">
                        <div
                            className="h-full rounded-full bg-white transition-[width] duration-200"
                            style={{ width: `${Math.max(uploadProgress, 5)}%` }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

const CreatePostModal = ({ onPostCreated }: CreatePostModalProps) => {
    const { userProfile, setIsPostModelOpen } = useAppContext();

    const [data, setData] = useState<PostRequest>({
        title: "",
        content: "",
    });
    const [files, setFiles] = useState<File[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isOptimizing, setIsOptimizing] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [isDraggingFiles, setIsDraggingFiles] = useState(false);
    const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

    const dialogRef = useRef<HTMLElement | null>(null);
    const titleInputRef = useRef<HTMLInputElement | null>(null);
    const contentInputRef = useRef<HTMLTextAreaElement | null>(null);
    const keepEditingRef = useRef<HTMLButtonElement | null>(null);
    const dragDepthRef = useRef(0);
    const submitLockRef = useRef(false);
    const restoreEditorFocusRef = useRef(false);

    const isBusy = isLoading || isOptimizing;
    const authorName = getDisplayName(userProfile);

    const previews = useMemo<PreviewFile[]>(
        () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
        [files],
    );

    useEffect(() => {
        return () => previews.forEach(({ url }) => URL.revokeObjectURL(url));
    }, [previews]);

    // Lock page scroll, focus the editor, and restore focus when the modal closes.
    useEffect(() => {
        const previouslyFocused =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        contentInputRef.current?.focus();

        return () => {
            document.body.style.overflow = previousOverflow;
            if (previouslyFocused && document.contains(previouslyFocused)) {
                previouslyFocused.focus();
            }
        };
    }, []);

    // Auto-grow the content textarea; the modal body handles long content.
    useLayoutEffect(() => {
        const textarea = contentInputRef.current;
        if (!textarea) return;
        textarea.style.height = "auto";
        textarea.style.height = `${textarea.scrollHeight}px`;
    }, [data.content, showDiscardConfirm]);

    useEffect(() => {
        if (showDiscardConfirm) {
            keepEditingRef.current?.focus();
            return;
        }
        if (restoreEditorFocusRef.current) {
            restoreEditorFocusRef.current = false;
            contentInputRef.current?.focus();
        }
    }, [showDiscardConfirm]);

    const handleFilesUpload = useCallback(
        async (newFiles: File[]) => {
            if (isLoading) return;
            if (isOptimizing) {
                toast.info("Please wait for media to finish processing.");
                return;
            }

            const remaining = MAX_FILES - files.length;
            if (remaining <= 0) {
                toast.info(`Maximum ${MAX_FILES} files per post.`);
                return;
            }
            const accepted = newFiles.slice(0, remaining);
            if (newFiles.length > remaining) {
                toast.info(
                    `Only added ${remaining} file${remaining > 1 ? "s" : ""} (limit: ${MAX_FILES}).`,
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
                if (submitError) setSubmitError(null);
            } catch (error: unknown) {
                toast.error(getApiErrorMessage(error, "Could not process this media. Please try again."));
            } finally {
                setIsOptimizing(false);
            }
        },
        [files, isLoading, isOptimizing, submitError],
    );

    const handleNativeFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length > 0) void handleFilesUpload(picked);
        e.target.value = "";
    };

    const handleFieldChange = (field: "title" | "content", value: string) => {
        setData((prev) => ({ ...prev, [field]: value }));
        if (submitError) setSubmitError(null);
    };

    const removeFile = (index: number) => {
        setFiles((current) => current.filter((_, i) => i !== index));
        if (submitError) setSubmitError(null);
    };

    const clearAllFiles = () => {
        setFiles([]);
        if (submitError) setSubmitError(null);
    };

    const hasUnsavedInput = () =>
        data.title.length > 0 || data.content.length > 0 || files.length > 0;

    const requestClose = () => {
        if (isLoading) return;
        if (hasUnsavedInput()) {
            setShowDiscardConfirm(true);
            return;
        }
        setIsPostModelOpen(false);
    };

    const handleKeepEditing = () => {
        restoreEditorFocusRef.current = true;
        setShowDiscardConfirm(false);
    };

    const handleDiscard = () => {
        setShowDiscardConfirm(false);
        setIsPostModelOpen(false);
    };

    const trimmedTitle = data.title.trim();
    const titleMissing = trimmedTitle.length === 0;
    const canSubmit = !titleMissing && !isBusy;
    const showTitleCounter = data.title.length >= TITLE_COUNTER_THRESHOLD;
    const showContentCounter = data.content.length >= CONTENT_COUNTER_THRESHOLD;

    const handleSubmit = async (e?: FormEvent<HTMLFormElement>) => {
        e?.preventDefault();
        setSubmitAttempted(true);

        if (titleMissing) {
            setSubmitError("Add a title to publish your post.");
            titleInputRef.current?.focus();
            return;
        }
        if (isBusy || submitLockRef.current) return;

        submitLockRef.current = true;
        setIsLoading(true);
        setSubmitError(null);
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
            if (!response.success) {
                setSubmitError(response.message || "Failed to publish post. Please try again.");
                return;
            }
            setIsPostModelOpen(false);
            toast.success("Post published!");
            onPostCreated?.();
        } catch (err: unknown) {
            setSubmitError(
                getApiErrorMessage(err, "We couldn't publish your post. Please try again."),
            );
        } finally {
            submitLockRef.current = false;
            setIsLoading(false);
            setUploadProgress(0);
        }
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                if (isLoading) return;
                if (showDiscardConfirm) {
                    handleKeepEditing();
                } else {
                    requestClose();
                }
                return;
            }

            if (e.key === "Tab") {
                const container = dialogRef.current;
                if (!container) return;
                const focusable = Array.from(
                    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
                ).filter((element) => element.getClientRects().length > 0);

                if (focusable.length === 0) {
                    e.preventDefault();
                    return;
                }

                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                const active = document.activeElement;

                if (e.shiftKey) {
                    if (active === first || !container.contains(active)) {
                        e.preventDefault();
                        last.focus();
                    }
                } else if (active === last || !container.contains(active)) {
                    e.preventDefault();
                    first.focus();
                }
                return;
            }

            if (!showDiscardConfirm && (e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void handleSubmit();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    });

    const handlePaste = (e: ReactClipboardEvent<HTMLElement>) => {
        if (isBusy || showDiscardConfirm) return;
        const pastedFiles = getMediaFilesFromClipboard(e.clipboardData);
        if (pastedFiles.length === 0) return;
        e.preventDefault();
        void handleFilesUpload(pastedFiles);
    };

    const handleDragEnter = (e: ReactDragEvent<HTMLDivElement>) => {
        if (!hasDraggedFiles(e.dataTransfer)) return;
        e.preventDefault();
        if (isBusy) return;
        dragDepthRef.current += 1;
        setIsDraggingFiles(true);
    };

    const handleDragOver = (e: ReactDragEvent<HTMLDivElement>) => {
        if (!hasDraggedFiles(e.dataTransfer)) return;
        e.preventDefault();
        if (isBusy) return;
        e.dataTransfer.dropEffect = "copy";
    };

    const handleDragLeave = () => {
        if (dragDepthRef.current === 0) return;
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setIsDraggingFiles(false);
    };

    const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDraggingFiles(false);
        if (isBusy) return;
        const droppedFiles = Array.from(e.dataTransfer.files || []);
        if (droppedFiles.length > 0) void handleFilesUpload(droppedFiles);
    };

    const counterClass = (value: number, max: number) =>
        value >= max
            ? "text-rose-700 dark:text-rose-400 font-medium"
            : "text-muted font-medium";

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--overlay)] sm:items-center sm:p-4"
            onMouseDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (showDiscardConfirm) {
                    handleKeepEditing();
                } else {
                    requestClose();
                }
            }}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            <section
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={showDiscardConfirm ? "discard-post-title" : "create-post-title"}
                aria-describedby={showDiscardConfirm ? "discard-post-message" : undefined}
                onPaste={handlePaste}
                className="relative flex h-full w-full flex-col overflow-hidden bg-surface sm:h-auto sm:max-h-[88vh] sm:max-w-[560px] sm:rounded-xl sm:border sm:border-line"
            >
                {isDraggingFiles && (
                    <div
                        className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-surface"
                        aria-hidden="true"
                    >
                        <UploadCloud size={34} className="text-brand" />
                        <span className="text-lg font-semibold text-ink">Drop to add</span>
                    </div>
                )}

                {showDiscardConfirm ? (
                    <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
                            <TriangleAlert size={20} />
                        </div>
                        <h2 id="discard-post-title" className="text-base font-semibold text-ink">
                            Discard post?
                        </h2>
                        <p id="discard-post-message" className="mt-1.5 max-w-sm text-sm text-muted">
                            You have unsaved changes. This can&apos;t be undone.
                        </p>
                        <div className="mt-6 flex w-full max-w-xs gap-2">
                            <button
                                ref={keepEditingRef}
                                type="button"
                                onClick={handleKeepEditing}
                                className="btn-secondary min-h-11 flex-1 px-4 text-sm"
                            >
                                Keep editing
                            </button>
                            <button
                                type="button"
                                onClick={handleDiscard}
                                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-md bg-rose-700 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-800"
                            >
                                Discard
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <header className="relative flex h-14 shrink-0 items-center justify-between border-b border-line px-2 sm:px-3">
                            <span className="h-11 w-11 shrink-0" aria-hidden="true" />
                            <h2
                                id="create-post-title"
                                className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[15px] font-semibold text-ink"
                            >
                                Create post
                            </h2>
                            <div className="flex items-center gap-1">
                                <button
                                    type="submit"
                                    form="create-post-form"
                                    disabled={!canSubmit}
                                    className="btn h-11 px-3.5 font-semibold sm:hidden"
                                >
                                    {isLoading || isOptimizing ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            <span className="sr-only">Post</span>
                                        </>
                                    ) : (
                                        "Post"
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={requestClose}
                                    disabled={isLoading}
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9"
                                    aria-label="Close create post"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </header>

                        <form
                            id="create-post-form"
                            onSubmit={handleSubmit}
                            noValidate
                            className="flex min-h-0 flex-1 flex-col"
                        >
                            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
                                {/* Author */}
                                <div className="flex items-center gap-3 px-4 pb-2 pt-4 sm:px-6">
                                    <Avatar
                                        src={userProfile?.profile}
                                        name={authorName}
                                        size="md"
                                    />
                                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                        <span className="max-w-full truncate text-[15px] font-semibold text-ink">
                                            {authorName}
                                        </span>
                                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-secondary">
                                            <Globe size={12} />
                                            Public
                                        </span>
                                    </div>
                                </div>

                                {/* Title */}
                                <div className="flex items-start gap-3 px-4 py-2 sm:px-6">
                                    <input
                                        ref={titleInputRef}
                                        id="post-title-input"
                                        type="text"
                                        name="title"
                                        value={data.title}
                                        maxLength={MAX_TITLE}
                                        onChange={(e) =>
                                            handleFieldChange("title", e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
                                                e.preventDefault();
                                                contentInputRef.current?.focus();
                                            }
                                        }}
                                        placeholder="Add a title"
                                        aria-label="Title"
                                        aria-required="true"
                                        aria-invalid={submitAttempted && titleMissing}
                                        aria-describedby={submitError ? "create-post-error" : undefined}
                                        className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[18px] font-semibold leading-normal text-ink placeholder:text-muted focus:outline-none"
                                    />
                                    {showTitleCounter && (
                                        <span
                                            className={`shrink-0 pt-1 text-xs tabular-nums ${counterClass(
                                                data.title.length,
                                                MAX_TITLE,
                                            )}`}
                                        >
                                            {data.title.length}/{MAX_TITLE}
                                        </span>
                                    )}
                                </div>

                                {/* Content */}
                                <div className="px-4 pb-3 pt-2 sm:px-6">
                                    <textarea
                                        ref={contentInputRef}
                                        id="post-content-input"
                                        name="content"
                                        value={data.content}
                                        maxLength={MAX_CONTENT}
                                        onChange={(e) =>
                                            handleFieldChange("content", e.target.value)
                                        }
                                        placeholder="What's happening?"
                                        aria-label="Post content"
                                        rows={1}
                                        className="min-h-[140px] w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[16px] leading-relaxed text-ink placeholder:text-muted focus:outline-none"
                                    />
                                    {showContentCounter && (
                                        <div className="mt-1 flex justify-end">
                                            <span
                                                className={`text-xs tabular-nums ${counterClass(
                                                    data.content.length,
                                                    MAX_CONTENT,
                                                )}`}
                                            >
                                                {data.content.length}/{MAX_CONTENT}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {isOptimizing && (
                                    <div
                                        className="flex items-center gap-2 px-4 pb-3 text-xs text-muted sm:px-6"
                                        role="status"
                                    >
                                        <Loader2 size={14} className="animate-spin" />
                                        Optimizing media…
                                    </div>
                                )}

                                {/* Media previews */}
                                {previews.length > 0 && (
                                    <div className="px-4 pb-4 sm:px-6">
                                        <div className="mb-2 flex items-center justify-between">
                                            <span className="text-xs text-muted">
                                                {files.length} of {MAX_FILES} media
                                            </span>
                                            <button
                                                type="button"
                                                onClick={clearAllFiles}
                                                disabled={isBusy}
                                                className="text-xs font-medium text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                Clear all
                                            </button>
                                        </div>
                                        <div
                                            className="grid grid-cols-3 gap-2 sm:grid-cols-4"
                                            aria-label="Attached media"
                                        >
                                            {previews.map((preview, index) => (
                                                <MediaPreviewTile
                                                    key={preview.url}
                                                    preview={preview}
                                                    index={index}
                                                    isUploading={isLoading}
                                                    uploadProgress={uploadProgress}
                                                    disabled={isBusy}
                                                    onRemove={removeFile}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="shrink-0 border-t border-line">
                                {submitError && (
                                    <div
                                        id="create-post-error"
                                        role="alert"
                                        className="flex items-start gap-2 px-4 pt-3 text-sm text-rose-700 dark:text-rose-400 sm:px-6"
                                    >
                                        <AlertCircle size={17} className="mt-0.5 shrink-0" />
                                        <span>{submitError}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
                                    <div>
                                        <label
                                            title="Add media"
                                            aria-disabled={files.length >= MAX_FILES || isBusy}
                                            className={`relative inline-flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink sm:h-10 sm:w-10 ${
                                                files.length >= MAX_FILES || isBusy
                                                    ? "cursor-not-allowed opacity-40"
                                                    : "cursor-pointer"
                                            }`}
                                        >
                                            <ImagePlus size={20} aria-hidden="true" />
                                            <input
                                                type="file"
                                                multiple
                                                accept="image/*,video/*"
                                                onChange={handleNativeFilePick}
                                                disabled={files.length >= MAX_FILES || isBusy}
                                                aria-label="Add media"
                                                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                                            />
                                        </label>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={!canSubmit}
                                        className="btn hidden h-10 px-5 font-semibold sm:inline-flex"
                                    >
                                        {isLoading ? (
                                            <>
                                                <Loader2 size={15} className="animate-spin" />
                                                <span>Posting...</span>
                                            </>
                                        ) : isOptimizing ? (
                                            <>
                                                <Loader2 size={15} className="animate-spin" />
                                                <span>Optimizing...</span>
                                            </>
                                        ) : (
                                            "Post"
                                        )}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </>
                )}
            </section>
        </div>
    );
};

export default CreatePostModal;
