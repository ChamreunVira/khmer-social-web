import {
    Bookmark,
    Clock,
    ExternalLink,
    Heart,
    Link2,
    MessageCircle,
    MoreHorizontal,
    Pencil,
    Send,
    Share2,
    Trash2,
    UserCheck,
    UserPlus,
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
import {
    getCachedComments,
    invalidateComments,
    removeCachedPost,
    updateCachedPost,
} from "../lib/postCache";
import { useAppContext } from "../context/appContext";
import { useClickOutside } from "../hooks/useClickOutside";
import EditPostModal from "./EditPostModal";
import VerifiedBadge from "./VerifiedBadge";
import { getApiErrorMessage } from "../lib/apiError";
import Avatar from "./Avatar";
import { formatPostTime, getDisplayName, getHandle } from "../lib/format";
import { getPostPath, getProfilePath } from "../lib/routes";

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
    const [showQuickComment, setShowQuickComment] = useState<boolean>(false);
    const [localPending, setLocalPending] = useState<boolean>(!!isPending);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
    const [menuOpen, setMenuOpen] = useState<boolean>(false);
    const [editOpen, setEditOpen] = useState<boolean>(false);
    const [quickComment, setQuickComment] = useState<string>("");
    const [sendingComment, setSendingComment] = useState<boolean>(false);

    const menuRef = useRef<HTMLDivElement>(null!);
    const quickCommentInputRef = useRef<HTMLInputElement>(null);
    const likeRequestPending = useRef(false);
    const navigate = useNavigate();

    const isLike = Boolean(likeByMe);
    const likeCount = like ?? 0;
    const commentCount = comments?.length ?? 0;

    const displayName = getDisplayName(author);
    const handle = getHandle(author);
    const timeLabel = formatPostTime(updatedAt || createdAt);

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
        const shareUrl = `${window.location.origin}${postPath}`;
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
        const shareUrl = `${window.location.origin}${postPath}`;
        const shareData = { title: title || "khsocial post", text: content || title, url: shareUrl };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await handleCopyLink();
            }
        } catch (error: unknown) {
            const errorName =
                typeof error === "object" && error !== null && "name" in error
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

    const toggleQuickComment = () => {
        setShowQuickComment((prev) => {
            const next = !prev;
            if (next) {
                window.requestAnimationFrame(() => quickCommentInputRef.current?.focus());
            }
            return next;
        });
    };

    const isSelf = currentUserId
        ? author?.userId === currentUserId
        : Boolean(currentUserProfile?.id) && author?.userId === currentUserProfile?.id;
    const authorRoute = getProfilePath(author?.nickname) ?? undefined;
    const postPath = getPostPath(id);

    return (
        <>
            <article
                className={
                    variant === "stream"
                        ? "flex gap-3 border-b border-line px-4 py-5 sm:px-6"
                        : "card flex gap-3 p-4 sm:p-5"
                }
            >
                {/* Left Column: 44px Avatar */}
                <button
                    type="button"
                    onClick={() => authorRoute && navigate(authorRoute)}
                    className="mt-0.5 shrink-0 self-start rounded-full"
                    aria-label={`View ${displayName}'s profile`}
                >
                    <Avatar src={author?.profile} name={displayName} size="post" />
                </button>

                {/* Right Column: Header, Body, Media, Actions */}
                <div className="min-w-0 flex-1 space-y-2.5">
                    {/* One-line Header: name, badge, @username, time, then "..." menu */}
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5 leading-[1.6]">
                            <button
                                type="button"
                                onClick={() => authorRoute && navigate(authorRoute)}
                                className="inline-flex min-w-0 items-center gap-1 text-left"
                            >
                                <span className="truncate text-[15px] font-semibold text-ink hover:underline">
                                    {displayName}
                                </span>
                                {author?.verified && <VerifiedBadge size="sm" />}
                            </button>
                            {handle && (
                                <span className="truncate text-[14px] text-muted">{handle}</span>
                            )}
                            <span className="shrink-0 text-[14px] text-muted" aria-hidden="true">
                                &middot;
                            </span>
                            <time
                                dateTime={updatedAt || createdAt}
                                className="shrink-0 text-[14px] text-muted"
                            >
                                {timeLabel}
                            </time>
                        </div>

                        <div className="relative shrink-0" ref={menuRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    setMenuOpen((prev) => !prev);
                                    setConfirmDelete(false);
                                }}
                                className="-mr-2 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink"
                                aria-label="Post options"
                            >
                                <MoreHorizontal size={18} />
                            </button>

                            {menuOpen && (
                                <div className="absolute right-0 top-full z-30 mt-1 w-48 rounded-2xl border border-line bg-surface p-1.5 shadow-sm">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMenuOpen(false);
                                            navigate(postPath);
                                        }}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-hover"
                                    >
                                        <ExternalLink size={14} className="text-muted" />
                                        View post
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleBookmark}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-hover"
                                    >
                                        <Bookmark
                                            size={14}
                                            className={saved ? "fill-current text-ink" : "text-muted"}
                                        />
                                        {saved ? "Unsave" : "Save post"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleCopyLink}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-hover"
                                    >
                                        <Link2 size={14} className="text-muted" />
                                        Copy link
                                    </button>

                                    {!isSelf &&
                                        (isFriend ? (
                                            <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted">
                                                <UserCheck size={14} />
                                                Friends
                                            </div>
                                        ) : isPending || localPending ? (
                                            <div className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-muted">
                                                <Clock size={14} />
                                                Request pending
                                            </div>
                                        ) : (
                                            author?.userId && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setMenuOpen(false);
                                                        void handleSendFriendRequest(author.userId);
                                                    }}
                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-brand transition-colors hover:bg-hover"
                                                >
                                                    <UserPlus size={14} />
                                                    Add friend
                                                </button>
                                            )
                                        ))}

                                    {isSelf && (
                                        <>
                                            <div className="my-1 border-t border-line" />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMenuOpen(false);
                                                    setEditOpen(true);
                                                }}
                                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-hover"
                                            >
                                                <Pencil size={14} className="text-muted" />
                                                Edit post
                                            </button>

                                            {!confirmDelete ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDelete(true)}
                                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                                >
                                                    <Trash2 size={14} />
                                                    Delete
                                                </button>
                                            ) : (
                                                <div className="mt-1 space-y-1.5 rounded-lg border border-rose-200 bg-rose-50 p-2 dark:border-rose-900 dark:bg-rose-950/40">
                                                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                                                        Delete post?
                                                    </p>
                                                    <div className="flex gap-1.5">
                                                        <button
                                                            type="button"
                                                            disabled={deleting}
                                                            onClick={handleDeletePost}
                                                            className="flex-1 rounded-full bg-rose-600 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                                        >
                                                            {deleting ? "..." : "Delete"}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDelete(false)}
                                                            className="flex-1 rounded-full border border-line bg-surface py-1.5 text-xs font-semibold text-ink"
                                                        >
                                                            Cancel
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

                    {/* Body */}
                    {(title || content) && (
                        <div className="space-y-1.5">
                            {title && (
                                <h2
                                    onClick={() => navigate(postPath)}
                                    className="cursor-pointer text-[15px] font-semibold leading-[1.6] text-ink transition-colors hover:text-brand"
                                >
                                    {title}
                                </h2>
                            )}
                            {content && (
                                <p className="whitespace-pre-wrap text-[15px] leading-[1.6] text-ink">
                                    {content}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Media */}
                    <PostMediaGallery
                        postId={id}
                        images={images}
                        image={image}
                        title={title}
                        className="rounded-2xl"
                    />

                    {/* Actions: Comment, Like, Share evenly spaced; Bookmark on far right */}
                    <div className="-mx-2 flex items-center justify-between pt-0.5">
                        <button
                            type="button"
                            onClick={toggleQuickComment}
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium transition-colors hover:bg-hover hover:text-ink ${
                                showQuickComment ? "text-ink" : "text-muted"
                            }`}
                            aria-label="Comment on post"
                            aria-expanded={showQuickComment}
                        >
                            <MessageCircle size={18} strokeWidth={1.75} />
                            {commentCount > 0 && <span className="tabular-nums">{commentCount}</span>}
                        </button>

                        <button
                            type="button"
                            onClick={handleLike}
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium transition-colors ${
                                isLike
                                    ? "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                    : "text-muted hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-950/30"
                            }`}
                            aria-label={isLike ? "Unlike post" : "Like post"}
                            aria-pressed={isLike}
                        >
                            <Heart
                                size={18}
                                strokeWidth={1.75}
                                className={isLike ? "fill-rose-500 text-rose-500" : ""}
                            />
                            {likeCount > 0 && <span className="tabular-nums">{likeCount}</span>}
                        </button>

                        <button
                            type="button"
                            onClick={handleShare}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
                            title="Share post"
                            aria-label="Share post"
                        >
                            <Share2 size={18} strokeWidth={1.75} />
                        </button>

                        <button
                            type="button"
                            onClick={handleBookmark}
                            className={`inline-flex min-h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-[13px] font-medium transition-colors hover:bg-hover hover:text-ink ${
                                saved ? "text-ink" : "text-muted"
                            }`}
                            title={saved ? "Remove bookmark" : "Save post"}
                            aria-label={saved ? "Remove bookmark" : "Save post"}
                            aria-pressed={saved}
                        >
                            <Bookmark
                                size={18}
                                strokeWidth={1.75}
                                className={saved ? "fill-current" : ""}
                            />
                        </button>
                    </div>

                    {/* Inline Comment Input — only after Comment is clicked */}
                    {showQuickComment && (
                        <form onSubmit={handleQuickComment} className="flex items-center gap-2 pt-1">
                            <Avatar
                                src={currentUserProfile?.profile}
                                name={getDisplayName(currentUserProfile)}
                                size="xs"
                            />
                            <input
                                ref={quickCommentInputRef}
                                type="text"
                                value={quickComment}
                                onChange={(e) => setQuickComment(e.target.value)}
                                placeholder="Write a comment..."
                                aria-label="Write a comment"
                                className="h-10 flex-1 rounded-full border border-line bg-subtle px-4 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:bg-surface focus:outline-none"
                            />
                            {commentCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setCommentOpen(true)}
                                    className="hidden shrink-0 text-xs font-medium text-brand hover:underline sm:inline"
                                >
                                    View all
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={sendingComment || !quickComment.trim()}
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-40 dark:text-slate-950"
                                aria-label="Send comment"
                            >
                                <Send size={15} />
                            </button>
                        </form>
                    )}
                </div>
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
