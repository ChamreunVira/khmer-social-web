import React, { useRef, useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import { toast } from "react-toastify";
import { postService } from "../service/PostService";
import { useClickOutside } from "../hooks/useClickOutside";

interface EditPostModalProps {
    postId: number;
    initialTitle: string;
    initialContent: string;
    onClose: () => void;
    onSaved: (updated: { title: string; content: string }) => void;
}

const EditPostModal: React.FC<EditPostModalProps> = ({
    postId,
    initialTitle,
    initialContent,
    onClose,
    onSaved,
}) => {
    const [title, setTitle] = useState(initialTitle || "");
    const [content, setContent] = useState(initialContent || "");
    const [saving, setSaving] = useState(false);
    const modalRef = useRef<HTMLDivElement>(null!);

    useClickOutside(modalRef, () => {
        if (!saving) onClose();
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() && !content.trim()) {
            toast.error("Post title or content cannot be empty.");
            return;
        }

        try {
            setSaving(true);
            await postService.update(postId, {
                title: title.trim(),
                content: content.trim(),
            });
            toast.success("Post updated!");
            onSaved({ title: title.trim(), content: content.trim() });
            onClose();
        } catch (err: any) {
            toast.error(err?.response?.data?.message || err?.message || "Failed to update post.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4">
            <div
                ref={modalRef}
                className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden"
            >
                <div className="px-6 py-4 flex justify-between items-center border-b border-slate-100 dark:border-slate-800">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Edit Post</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
                        aria-label="Close edit modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="p-6 space-y-4">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                                Title
                            </label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Post title..."
                                className="w-full px-3.5 py-2.5 text-base font-semibold placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/70 dark:bg-slate-800/70 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 outline-none text-slate-900 dark:text-white transition-all"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                                Content
                            </label>
                            <textarea
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                placeholder="Write your post content..."
                                rows={6}
                                className="w-full p-3.5 resize-none text-sm leading-relaxed text-slate-700 dark:text-slate-200 placeholder:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/70 dark:bg-slate-800/70 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all"
                            />
                        </div>
                    </div>

                    <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="btn-secondary text-sm px-4 py-2"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving || (!title.trim() && !content.trim())}
                            className="btn text-sm px-5 py-2 gap-2"
                        >
                            {saving ? (
                                <>
                                    <Loader2 size={15} className="animate-spin" />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <Save size={15} />
                                    <span>Save changes</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </section>
    );
};

export default EditPostModal;
