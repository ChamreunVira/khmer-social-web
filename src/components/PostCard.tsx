import {
    Bookmark,
    Clock,
    ExternalLink,
    Heart,
    Link2,
    MessageCircleMore,
    MoreHorizontal,
    Pencil,
    Send,
    Share2,
    Trash2,
    UserCheck,
    UserPlus2,
} from "lucide-react";
import type React from "react";
import type { PostResponse } from "../types/post";
import type { UserResponse } from "../types/auth";
import { memo, useRef, useState } from "react";
import { postService } from "../service/PostService";
import { commentService } from "../service/commentService";
import { toast } from "react-toastify";
import PopupPostComment from "./CommentModal";
import { friendService } from "../service/friendService";
import { useNavigate } from "react-router-dom";
import PostMediaGallery from "./PostMediaGallery";
import { getCachedComments, invalidateComments, removeCachedPost, updateCachedPost } from "../lib/postCache";
import { useAppContext } from "../context/appContext";
import { useClickOutside } from "../hooks/useClickOutside";
import EditPostModal from "./EditPostModal";
import VerifiedBadge from "./VerifiedBadge";
import { getApiErrorMessage } from "../lib/apiError";

interface PostCardProps extends PostResponse {
    variant?: "card" | "stream";
    isFriend?: boolean;
    isPending?: boolean;
    currentUserId?: number;
    currentUserProfile?: UserResponse | null;
    onDeleted?: (postId: number) => void;
    onUpdated?: (postId: number, changes: Partial<PostResponse>) => void;
}

const PostCard: React.FC<PostCardProps> = ({
    id,
    variant = "card",
    currentUserProfile,
    title,
    content,
    image,
    images,
    author,
    comments,
    like,
    likeByMe,
    createdAt,
    updatedAt,
    isFriend,
    isPending,
    currentUserId,
    onDeleted,
    onUpdated,
}) => {
    const context = useAppContext();
    const saved = context.isPostSaved(id);

    const [commentOpen, setCommentOpen] = useState<boolean>(false);
    const [localPending, setLocalPending] = useState<boolean>(!!isPending);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
    const [menuOpen, setMenuOpen] = useState<boolean>(false);
    const [editOpen, setEditOpen] = useState<boolean>(false);
    const [quickComment, setQuickComment] = useState<string>("");
    const [sendingComment, setSendingComment] = useState<boolean>(false);

    const menuRef = useRef<HTMLDivElement>(null!);
    const likeRequestPending = useRef(false);
    const navigate = useNavigate();

    const isLike = Boolean(likeByMe);
    const likeCount = like ?? 0;
    const commentCount = comments?.length ?? 0;

    const applyOptimisticUpdate = (changes: Partial<PostResponse>) => {
        updateCachedPost(id, changes);
        onUpdated?.(id, changes);
    };

    useClickOutside(menuRef, () => {
        setMenuOpen(false);
        setConfirmDelete(false);
    });

    const handleDeletePost = async () => {
        if (deleting) return;
        try {
            setDeleting(true);
            await postService.delete(id);
            removeCachedPost(id);
            toast.success("Post deleted successfully.");
            setMenuOpen(false);
            onDeleted?.(id);
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "You don't have permission to delete this post."));
        } finally {
            setDeleting(false);
            setConfirmDelete(false);
        }
    };

    const handleLike = async () => {
        if (likeRequestPending.current) return;
        likeRequestPending.current = true;

        const nextIsLike = !isLike;
        const nextLikeCount = Math.max(0, likeCount + (nextIsLike ? 1 : -1));
        applyOptimisticUpdate({ like: nextLikeCount, likeByMe: nextIsLike });

        try {
            await postService.toggleLike(id);
        } catch (error: unknown) {
            applyOptimisticUpdate({ like: likeCount, likeByMe: isLike });
            toast.error(getApiErrorMessage(error, "Could not update like. Please try again."));
        } finally {
            likeRequestPending.current = false;
        }
    };

    const handleCopyLink = async () => {
        const shareUrl = `${window.location.origin}/posts/${id}`;
        try {
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(shareUrl);
                toast.success("Post link copied to your clipboard.");
            } else {
                window.prompt("Copy this post link", shareUrl);
            }
        } catch {
            toast.error("Unable to copy link.");
        } finally {
            setMenuOpen(false);
        }
    };

    const handleShare = async () => {
        const shareUrl = `${window.location.origin}/posts/${id}`;
        const shareData = { title: title || "KH Social post", text: content || title, url: shareUrl };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await handleCopyLink();
            }
        } catch (error: unknown) {
            const errorName = typeof error === "object" && error !== null && "name" in error
                ? String((error as { name?: unknown }).name)
                : "";
            if (errorName !== "AbortError") toast.error("Unable to share this post.");
        }
    };

    const handleBookmark = () => {
        const added = context.toggleSavePost(id);
        toast.success(added ? "Post saved." : "Removed from saved.");
        setMenuOpen(false);
    };

    const handleSendFriendRequest = async (receiverId: number) => {
        try {
            const message = await friendService.sendRequest(receiverId);
            setLocalPending(true);
            toast.success(message || "Friend request sent.");
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Could not send friend request"));
        }
    };

    const handleQuickComment = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = quickComment.trim();
        if (!text || sendingComment) return;
        try {
            setSendingComment(true);
            const response = await commentService.comment(id, { content: text });
            if (!response.success) throw new Error(response.message || "Failed to add comment");
            setQuickComment("");
            invalidateComments(id);
            toast.success("Comment added");
            try {
                const nextComments = await getCachedComments(id, comments, true);
                applyOptimisticUpdate({ comments: nextComments });
            } catch (refreshError: unknown) {
                console.error("Failed to refresh comments after posting", refreshError);
            }
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to add comment"));
        } finally {
            setSendingComment(false);
        }
    };

    const isSelf = currentUserId
        ? author?.userId === currentUserId
        : Boolean(currentUserProfile?.id) && author?.userId === currentUserProfile?.id;
    const authorRoute = author?.nickname ? `/${author.nickname.replace(/^@/, "")}` : undefined;

    return (
        <>
            <article
                className={
                    variant === "stream"
                        ? "px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-900/40 transition-colors space-y-3"
                        : "card p-4 sm:p-5 space-y-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                }
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={() => authorRoute && navigate(authorRoute)}
                        className="flex items-center gap-2.5 text-left group min-w-0"
                    >
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-semibold text-slate-600 dark:text-slate-300 text-xs">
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
                        <div className="leading-tight min-w-0">
                            <h4 className="text-slate-900 dark:text-white font-semibold text-sm group-hover:underline truncate flex items-center gap-1">
                                <span className="truncate">{author?.username}</span>
                                {author?.verified && <VerifiedBadge size="sm" />}
                            </h4>
                            <p className="text-slate-400 text-xs mt-0.5 truncate">
                                {author?.nickname ? `${author.nickname} · ` : ""}
                                {updatedAt || createdAt}
                            </p>
                        </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {!isSelf && (
                            isFriend ? (
                                <span className="px-2 py-1 text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-sm flex items-center gap-1 border border-emerald-200 dark:border-emerald-900">
                                    <UserCheck className="w-3 h-3" />
                                    <span className="hidden sm:inline">Friend</span>
                                </span>
                            ) : isPending || localPending ? (
                                <span className="px-2 py-1 text-[11px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-sm flex items-center gap-1 border border-amber-200 dark:border-amber-900">
                                    <Clock className="w-3 h-3" />
                                    <span className="hidden sm:inline">Pending</span>
                                </span>
                            ) : (
                                author?.userId && (
                                    <button
                                        type="button"
                                        onClick={() => handleSendFriendRequest(author.userId)}
                                        className="px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-900 rounded-sm transition-colors flex items-center gap-1"
                                        title="Add Friend"
                                    >
                                        <UserPlus2 size={13} />
                                        <span>Add</span>
                                    </button>
                                )
                            )
                        )}

                        <div className="relative" ref={menuRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    setMenuOpen((prev) => !prev);
                                    setConfirmDelete(false);
                                }}
                                className="p-1.5 rounded-sm text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                                aria-label="Post options"
                            >
                                <MoreHorizontal size={17} />
                            </button>

                            {menuOpen && (
                                <div className="absolute right-0 mt-1 w-44 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 z-30">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMenuOpen(false);
                                            navigate(`/posts/${id}`);
                                        }}
                                        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                    >
                                        <ExternalLink size={13} className="text-slate-400" />
                                        View post
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleBookmark}
                                        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                    >
                                        <Bookmark
                                            size={13}
                                            className={saved ? "text-indigo-500 fill-indigo-500" : "text-slate-400"}
                                        />
                                        {saved ? "Unsave" : "Save post"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleCopyLink}
                                        className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                    >
                                        <Link2 size={13} className="text-slate-400" />
                                        Copy link
                                    </button>

                                    {isSelf && (
                                        <>
                                            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    setEditOpen(true);
                                                }}
                                                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-sm transition-colors"
                                            >
                                                <Pencil size={13} className="text-slate-400" />
                                                Edit post
                                            </button>

                                            {!confirmDelete ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDelete(true)}
                                                    className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-sm transition-colors"
                                                >
                                                    <Trash2 size={13} />
                                                    Delete
                                                </button>
                                            ) : (
                                                <div className="p-2 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-sm space-y-1.5 mt-1">
                                                    <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                                        Delete post?
                                                    </p>
                                                    <div className="flex gap-1">
                                                        <button
                                                            type="button"
                                                            disabled={deleting}
                                                            onClick={handleDeletePost}
                                                            className="flex-1 text-[11px] font-semibold bg-rose-600 hover:bg-rose-700 text-white py-1 rounded-sm disabled:opacity-50"
                                                        >
                                                            {deleting ? "..." : "Yes"}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDelete(false)}
                                                            className="flex-1 text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 py-1 rounded-sm border border-slate-200 dark:border-slate-700"
                                                        >
                                                            No
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div className="space-y-1.5">
                    {title && (
                        <h2
                            onClick={() => navigate(`/posts/${id}`)}
                            className="text-base font-bold text-slate-900 dark:text-white leading-snug cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                        >
                            {title}
                        </h2>
                    )}
                    {content && (
                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                            {content}
                        </p>
                    )}
                </div>

                {/* Media */}
                <PostMediaGallery postId={id} images={images} image={image} title={title} className="rounded-sm" />

                {/* Actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1 sm:gap-2">
                        <button
                            type="button"
                            onClick={handleLike}
                            className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-sm text-xs font-medium transition-colors ${
                                isLike
                                    ? "text-rose-600 bg-rose-50 dark:bg-rose-950/50"
                                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600"
                            }`}
                        >
                            <Heart size={15} className={isLike ? "fill-rose-500 text-rose-500" : ""} />
                            <span className="tabular-nums">
                                {likeCount} {likeCount === 1 ? "Like" : "Likes"}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setCommentOpen(true)}
                            className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-sm text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                        >
                            <MessageCircleMore size={15} />
                            <span className="tabular-nums">
                                {commentCount} {commentCount === 1 ? "Comment" : "Comments"}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={handleShare}
                            className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-sm text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                            title="Share post"
                            aria-label="Share post"
                        >
                            <Share2 size={15} />
                            <span className="hidden sm:inline">Share</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleBookmark}
                        className={`p-1.5 rounded-sm text-xs font-medium transition-colors ${
                            saved
                                ? "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50"
                                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600"
                        }`}
                        title={saved ? "Remove bookmark" : "Save post"}
                        aria-label={saved ? "Remove bookmark" : "Save post"}
                    >
                        <Bookmark size={15} className={saved ? "fill-indigo-500 text-indigo-500" : ""} />
                    </button>
                </div>

                {/* Inline Comment Input */}
                <form
                    onSubmit={handleQuickComment}
                    className="flex items-center gap-2 pt-1"
                >
                    {currentUserProfile?.profile ? (
                        <img
                            src={currentUserProfile.profile}
                            alt={currentUserProfile.username}
                            loading="lazy"
                            decoding="async"
                            className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                    ) : (
                        <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center justify-center border border-slate-200 dark:border-slate-700 shrink-0">
                            {currentUserProfile?.username?.[0]?.toUpperCase() || "U"}
                        </div>
                    )}
                    <input
                        type="text"
                        value={quickComment}
                        onChange={(e) => setQuickComment(e.target.value)}
                        placeholder="Write a comment..."
                        className="flex-1 h-8 px-3 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-400 outline-none transition-colors"
                    />
                    {quickComment.trim() && (
                        <button
                            type="submit"
                            disabled={sendingComment}
                            className="p-1.5 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shrink-0"
                            aria-label="Send comment"
                        >
                            <Send size={13} />
                        </button>
                    )}
                </form>
            </article>

            {commentOpen && (
                <PopupPostComment
                    post={{
                        id,
                        title,
                        content,
                        image,
                        images,
                        author,
                        comments,
                        like: likeCount,
                        likeByMe: isLike,
                        createdAt,
                        updatedAt,
                    }}
                    onClose={() => setCommentOpen(false)}
                    onCommentsChanged={(nextComments) => {
                        applyOptimisticUpdate({ comments: nextComments });
                    }}
                />
            )}

            {editOpen && (
                <EditPostModal
                    postId={id}
                    initialTitle={title}
                    initialContent={content}
                    onClose={() => setEditOpen(false)}
                    onSaved={({ title: nextTitle, content: nextContent }) => {
                        applyOptimisticUpdate({ title: nextTitle, content: nextContent });
                    }}
                />
            )}
        </>
    );
};

export default memo(PostCard);
