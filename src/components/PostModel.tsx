import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import type { PostRequest } from "../types/post";
import {
    Film,
    ImagePlus,
    Loader2,
    Send,
    Trash2,
    X,
} from "lucide-react";
import { AppContextProvider } from "../context/AppContext";
import FileDropzone from "./FileDropzone";
import { useClickOutside } from "../hooks/useClickOutside";
import { toast } from "react-toastify";
import { postService } from "../service/PostService";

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
    const [files, setFiles] = useState<File[]>([]);
    const [showDropzone, setShowDropzone] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const modelRef = useRef<HTMLDivElement>(null!);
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

    const handleFilesUpload = (newFiles: File[]) => {
        const remaining = MAX_FILES - files.length;
        if (remaining <= 0) {
            toast.info(`Maximum ${MAX_FILES} files per post.`);
            return;
        }
        const accepted = newFiles.slice(0, remaining);
        if (newFiles.length > remaining) {
            toast.info(`Only added ${remaining} file${remaining > 1 ? "s" : ""} (limit: ${MAX_FILES}).`);
        }
        setFiles((current) => [...current, ...accepted]);
        setShowDropzone(false);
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

    const canSubmit = Boolean(
        (data.title.trim() || data.content.trim() || files.length > 0) && !isLoading
    );

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!canSubmit) return;

        setIsLoading(true);
        const form = new FormData();
        form.append("title", data.title.trim());
        form.append("content", data.content.trim());
        files.forEach((file) => form.append("files", file));

        try {
            const response = await postService.create(form);
            if (response.success) {
                setIsPostModelOpen?.(false);
                toast.success("Post published!");
                onPostCreated?.();
            }
        } catch (err: any) {
            toast.error(err?.response?.data?.message || err?.message || "Failed to publish post.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canSubmit) {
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
                <div className="px-5 py-3.5 flex justify-between items-center border-b border-slate-100 dark:border-slate-800 shrink-0">
                    <h2
                        id="create-post-title"
                        className="text-base font-bold text-slate-900 dark:text-white"
                    >
                        Create Post
                    </h2>
                    <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => setIsPostModelOpen?.(false)}
                        className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors disabled:opacity-50"
                        aria-label="Close modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                    <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                        {/* Author Row */}
                        <div className="flex items-center gap-3">
                            {userProfile?.profile ? (
                                <img
                                    src={userProfile.profile}
                                    alt={userProfile.username}
                                    className="w-10 h-10 rounded-full object-cover ring-2 ring-indigo-100 dark:ring-indigo-900 shrink-0"
                                />
                            ) : (
                                <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-semibold text-sm shrink-0">
                                    {userProfile?.username?.[0]?.toUpperCase() || "U"}
                                </div>
                            )}
                            <div className="min-w-0 leading-tight">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                    {userProfile?.username || "You"}
                                </p>
                                {userProfile?.nickname && (
                                    <p className="text-xs text-slate-400 truncate mt-0.5">
                                        {userProfile.nickname}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Title */}
                        <div>
                            <input
                                type="text"
                                name="title"
                                value={data.title}
                                maxLength={MAX_TITLE}
                                onChange={handleChange}
                                placeholder="Title (optional)"
                                autoFocus
                                className="w-full px-3.5 py-2.5 text-base font-semibold placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/60 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 outline-none text-slate-900 dark:text-white transition-all"
                            />
                            {data.title.length > MAX_TITLE - 25 && (
                                <p className="text-[11px] text-slate-400 text-right mt-1 tabular-nums">
                                    {data.title.length}/{MAX_TITLE}
                                </p>
                            )}
                        </div>

                        {/* Content */}
                        <div>
                            <textarea
                                name="content"
                                value={data.content}
                                maxLength={MAX_CONTENT}
                                onChange={handleChange}
                                onKeyDown={handleEditorKeyDown}
                                placeholder="Write your post... (Ctrl+Enter to publish)"
                                rows={5}
                                className="w-full p-3.5 resize-none text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/60 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                            />
                            <div className="flex items-center justify-between mt-1 px-0.5">
                                <span className="text-[11px] text-slate-400">
                                    Press <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]">Ctrl</kbd>+<kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]">Enter</kbd> to publish
                                </span>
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
                        </div>

                        {/* Attached Media Previews */}
                        {previews.length > 0 && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                        {files.length} / {MAX_FILES} media ({formatFileSize(totalSize)})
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

                        {/* Drag & Drop Zone (shown on toggle or when user wants drag-drop) */}
                        {showDropzone && (
                            <div className="relative border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl hover:border-indigo-400 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-colors">
                                <button
                                    type="button"
                                    onClick={() => setShowDropzone(false)}
                                    className="absolute top-2 right-2 z-10 p-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700"
                                    aria-label="Hide dropzone"
                                >
                                    <X size={13} />
                                </button>
                                <FileDropzone sendFiles={handleFilesUpload} isMinimal={true} />
                            </div>
                        )}
                    </div>

                    {/* Footer Toolbar */}
                    <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-1.5">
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
                                disabled={files.length >= MAX_FILES}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:text-indigo-600 transition-colors disabled:opacity-45"
                            >
                                <ImagePlus size={15} className="text-emerald-500" />
                                Add Media
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowDropzone((prev) => !prev)}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                    showDropzone
                                        ? "bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300"
                                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/60"
                                }`}
                            >
                                Dropzone
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="btn px-5 py-2 text-sm gap-2 shrink-0"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 size={15} className="animate-spin" />
                                    <span>Publishing...</span>
                                </>
                            ) : (
                                <>
                                    <span>Publish</span>
                                    <Send size={14} />
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </section>
    );
};

export default PostModelPost;
