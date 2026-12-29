import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Send, Type, X } from "lucide-react";
import { toast } from "react-toastify";
import type { StoryResponse } from "../types/story";
import { storyService } from "../service/storyService";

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

const StoryCreatorModal: React.FC<StoryCreatorModalProps> = ({
    onClose,
    onCreated,
}) => {
    const [mode, setMode] = useState<"image" | "text">("image");
    const [caption, setCaption] = useState("");
    const [bgColor, setBgColor] = useState(BG_PRESETS[0]);
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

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

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = e.target.files?.[0];
        if (!picked) return;
        if (!picked.type.startsWith("image/")) {
            toast.error("Please select an image file.");
            return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setFile(picked);
        setPreviewUrl(URL.createObjectURL(picked));
        setMode("image");
        e.target.value = "";
    };

    const clearImage = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setFile(null);
    };

    const canSubmit =
        !saving && (mode === "image" ? Boolean(file) : Boolean(caption.trim()));

    const handlePublish = async () => {
        if (!canSubmit) return;
        try {
            setSaving(true);
            const form = new FormData();
            form.append("type", mode);
            if (caption.trim()) form.append("caption", caption.trim());
            if (mode === "image" && file) {
                form.append("file", file);
            } else if (mode === "text") {
                form.append("bgColor", bgColor);
            }

            const response = await storyService.create(form);
            if (response.success && response.data) {
                toast.success("Story posted");
                onCreated(response.data);
                onClose();
            }
        } catch (err: any) {
            toast.error(err?.response?.data?.message || err?.message || "Failed to post story");
        } finally {
            setSaving(false);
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
                        accept="image/*"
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
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full aspect-[9/10] max-h-64 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 bg-slate-50 dark:bg-slate-800/50 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 transition-colors"
                                >
                                    <ImagePlus size={28} className="text-slate-400" />
                                    <span className="text-sm font-medium">Choose a photo</span>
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
                </div>

                {/* Footer */}
                <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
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
                                Posting...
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
