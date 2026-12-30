import type React from "react";
import { Check, Pencil, Send, Trash2, X } from "lucide-react";
import type { PostResponse } from "../types/post";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ComemntRequest, CommentResponse } from "../types/comment";
import { commentService } from "../service/commentService";
import { getCachedComments, invalidateComments } from "../lib/postCache";
import PostMediaGallery from "./PostMediaGallery";
import { toast } from "react-toastify";
import { useAppContext } from "../context/appContext";
import VerifiedBadge from "./VerifiedBadge";
import { getApiErrorMessage } from "../lib/apiError";

interface PopupPostProps {
    post: PostResponse;
    onClose: () => void;
    onCommentsChanged?: (comments: CommentResponse[]) => void;
}

const PopupPostComment: React.FC<PopupPostProps> = ({ post, onClose, onCommentsChanged }) => {
    const { id, title, content, image, images, author, createdAt, updatedAt } = post;
    const { userProfile } = useAppContext();
    const currentUserId = userProfile?.id;

    const [data, setData] = useState<ComemntRequest>({
        content: "",
    });
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [comments, setComments] = useState<CommentResponse[]>(post.comments ?? []);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingText, setEditingText] = useState<string>("");
    const [busyCommentId, setBusyCommentId] = useState<number | null>(null);

    const initialCommentsRef = useRef(post.comments);
    initialCommentsRef.current = post.comments;
    const onCommentsChangedRef = useRef(onCommentsChanged);
    onCommentsChangedRef.current = onCommentsChanged;

    const fetchComments = useCallback(async (force = false) => {
        try {
            const nextComments = await getCachedComments(id, initialCommentsRef.current, force);
            setComments(nextComments);
            onCommentsChangedRef.current?.(nextComments);
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Unable to load comments. Please try again."));
        }
    }, [id]);

    useEffect(() => {
        void fetchComments();
    }, [fetchComments]);

    const handlePostComment = async () => {
        if (!data.content.trim() || isLoading) return;
        try {
            setIsLoading(true);
            const response = await commentService.comment(id, { content: data.content.trim() });
            if (!response.success) throw new Error(response.message || "Unable to post comment");
            setData({ content: "" });
            invalidateComments(id);
            await fetchComments(true);
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to post comment."));
        } finally {
            setIsLoading(false);
        }
    };

    const handleSaveEdit = async (commentId: number) => {
        if (!editingText.trim()) return;
        try {
            setBusyCommentId(commentId);
            const response = await commentService.update(commentId, { content: editingText.trim() });
            if (!response.success) throw new Error(response.message || "Unable to update comment");
            const nextComments = comments.map((comment) =>
                comment.id === commentId ? { ...comment, content: editingText.trim() } : comment
            );
            setComments(nextComments);
            onCommentsChangedRef.current?.(nextComments);
            invalidateComments(id);
            setEditingId(null);
            setEditingText("");
            toast.success("Comment updated.");
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to update comment."));
        } finally {
            setBusyCommentId(null);
        }
    };

    const handleDeleteComment = async (commentId: number) => {
        try {
            setBusyCommentId(commentId);
            const response = await commentService.delete(commentId);
            if (response && !response.success) throw new Error(response.message || "Unable to delete comment");
            const nextComments = comments.filter((comment) => comment.id !== commentId);
            setComments(nextComments);
            onCommentsChangedRef.current?.(nextComments);
            invalidateComments(id);
            toast.success("Comment deleted.");
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to delete comment."));
        } finally {
            setBusyCommentId(null);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handlePostComment();
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4">
            <div className="absolute inset-0" onClick={onClose} />

            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200/80 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col relative z-10">
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 bg-white/80 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-600 dark:text-slate-300 transition-colors z-20 backdrop-blur-md shadow-sm"
                    aria-label="Close comments"
                >
                    <X size={18} />
                </button>

                <div className="overflow-y-auto flex-1 custom-scrollbar">
                    <PostMediaGallery
                        postId={id}
                        images={images}
                        image={image}
                        title={title}
                        className="rounded-none border-x-0 border-t-0"
                    />

                    <div className="p-6">
                        {/* Author */}
                        <div className="flex items-center gap-3 mb-5">
                            <div className="w-11 h-11 rounded-full overflow-hidden bg-indigo-50 dark:bg-indigo-950 shrink-0 ring-2 ring-slate-100 dark:ring-slate-800 flex items-center justify-center font-semibold text-indigo-600 dark:text-indigo-300">
                                {author?.profile ? (
                                    <img
                                        src={author.profile}
                                        alt={author.username}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    author?.username?.[0]?.toUpperCase() || "U"
                                )}
                            </div>
                            <div>
                                <h3 className="font-semibold text-slate-900 dark:text-white leading-tight text-sm flex items-center gap-1">
                                    <span>{author?.username}</span>
                                    {author?.verified && <VerifiedBadge size="xs" />}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">{updatedAt || createdAt}</p>
                            </div>
                        </div>

                        {title && (
                            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                                {title}
                            </h2>
                        )}
                        {content && (
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap mb-6 text-sm">
                                {content}
                            </p>
                        )}

                        <div className="border-t border-slate-100 dark:border-slate-800 my-5" />

                        {/* Comments */}
                        <div className="space-y-4">
                            <h3 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                                Comments
                                <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full text-xs font-semibold">
                                    {comments.length}
                                </span>
                            </h3>

                            {comments.length > 0 ? (
                                <div className="space-y-3.5">
                                    {comments.map((comment) => {
                                        const isOwner = !!currentUserId && comment.userId === currentUserId;
                                        const isEditing = editingId === comment.id;
                                        const isBusy = busyCommentId === comment.id;

                                        return (
                                            <div key={comment.id} className="flex gap-2.5 group">
                                                <div className="w-8 h-8 shrink-0 rounded-full overflow-hidden bg-indigo-50 dark:bg-indigo-950 ring-1 ring-slate-200 dark:ring-slate-700 flex items-center justify-center text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                                                    {comment.profile || comment.image ? (
                                                        <img
                                                            src={comment.profile || comment.image}
                                                            alt={comment.username}
                                                            loading="lazy"
                                                            decoding="async"
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        comment.username?.[0]?.toUpperCase() || "U"
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2.5 rounded-2xl rounded-tl-sm border border-slate-100 dark:border-slate-700/60">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="font-semibold text-xs text-slate-900 dark:text-white inline-flex items-center gap-1">
                                                                {comment.username}
                                                                {comment.verified && <VerifiedBadge size="xs" />}
                                                            </span>
                                                            {isOwner && !isEditing && (
                                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setEditingId(comment.id);
                                                                            setEditingText(comment.content);
                                                                        }}
                                                                        className="p-1 text-slate-400 hover:text-indigo-600 rounded-md transition-colors"
                                                                        title="Edit comment"
                                                                        aria-label="Edit comment"
                                                                    >
                                                                        <Pencil size={12} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={isBusy}
                                                                        onClick={() => handleDeleteComment(comment.id)}
                                                                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors disabled:opacity-50"
                                                                        title="Delete comment"
                                                                        aria-label="Delete comment"
                                                                    >
                                                                        <Trash2 size={12} />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {isEditing ? (
                                                            <div className="flex items-center gap-2 mt-1.5">
                                                                <input
                                                                    type="text"
                                                                    value={editingText}
                                                                    onChange={(e) => setEditingText(e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === "Enter") handleSaveEdit(comment.id);
                                                                        if (e.key === "Escape") setEditingId(null);
                                                                    }}
                                                                    autoFocus
                                                                    className="flex-1 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-lg px-2.5 py-1.5 text-sm text-slate-800 dark:text-slate-100 outline-none"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    disabled={isBusy || !editingText.trim()}
                                                                    onClick={() => handleSaveEdit(comment.id)}
                                                                    className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                                                                    aria-label="Save comment"
                                                                >
                                                                    <Check size={14} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setEditingId(null)}
                                                                    className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200"
                                                                    aria-label="Cancel edit"
                                                                >
                                                                    <X size={14} />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed mt-0.5">
                                                                {comment.content}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <span className="text-[11px] text-slate-400 ml-2 mt-1 inline-block">
                                                        {comment.createAt}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-8 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                                    <p className="text-slate-400 text-sm">
                                        No comments yet. Be the first to comment!
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Comment Input Footer */}
                <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <div className="flex gap-2.5">
                        <input
                            value={data.content}
                            onChange={(e) => setData({ content: e.target.value })}
                            onKeyDown={handleKeyDown}
                            type="text"
                            placeholder="Write a comment..."
                            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 rounded-xl px-4 py-2.5 text-sm outline-none transition-all placeholder:text-slate-400 text-slate-800 dark:text-slate-100"
                        />
                        <button
                            type="button"
                            disabled={isLoading || !data.content.trim()}
                            onClick={handlePostComment}
                            className="btn px-4 py-2.5 text-sm gap-1.5 shrink-0"
                        >
                            <span>{isLoading ? "Sending..." : "Post"}</span>
                            <Send size={15} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PopupPostComment;
