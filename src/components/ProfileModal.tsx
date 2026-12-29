import React, { useEffect, useState, useContext } from "react";
import {
    Calendar,
    Clock,
    ExternalLink,
    Heart,
    Mail,
    MapPin,
    MessageSquare,
    Phone,
    User,
    UserCheck,
    UserPlus,
    X,
} from "lucide-react";
import type { UserResponse } from "../types/auth";
import type { PostResponse } from "../types/post";
import { atuhService } from "../service/authService";
import { postService } from "../service/PostService";
import { AppContextProvider } from "../context/AppContext";
import { friendService } from "../service/friendService";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import VerifiedBadge from "./VerifiedBadge";

interface UserProfileModalProps {
    userId: number;
    onClose: () => void;
    onOpenPost?: (post: PostResponse) => void;
}

const isVideoUrl = (url: string) => /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(url);

const UserProfileModal: React.FC<UserProfileModalProps> = ({ userId, onClose, onOpenPost }) => {
    const context = useContext(AppContextProvider);
    const currentUser = context?.userProfile ?? null;
    const navigate = useNavigate();

    const [user, setUser] = useState<UserResponse | null>(null);
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [isFriend, setIsFriend] = useState<boolean>(false);
    const [isPending, setIsPending] = useState<boolean>(false);
    const [actionLoading, setActionLoading] = useState<boolean>(false);

    const isSelf = currentUser?.id === userId;

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKey);
        };
    }, [onClose]);

    useEffect(() => {
        let active = true;
        const fetchProfileAndPosts = async () => {
            try {
                setLoading(true);
                const [userRes, postsRes, friendsList] = await Promise.all([
                    atuhService.getUserById(userId),
                    postService.getPostsByUserId(userId),
                    currentUser?.id ? friendService.getFriends(currentUser.id) : Promise.resolve([]),
                ]);

                if (!active) return;
                if (userRes.data) setUser(userRes.data);
                if (postsRes.data) setPosts(postsRes.data);
                if (Array.isArray(friendsList)) {
                    setIsFriend(friendsList.some((f) => f.userId === userId));
                }
            } catch (e) {
                if (!active) return;
                console.error("Error loading user profile:", e);
                toast.error("Failed to load profile");
            } finally {
                if (active) setLoading(false);
            }
        };

        if (userId) fetchProfileAndPosts();
        return () => {
            active = false;
        };
    }, [userId, currentUser?.id]);

    const handleAddFriend = async () => {
        if (!userId) return;
        try {
            setActionLoading(true);
            await friendService.sendRequest(userId);
            setIsPending(true);
            toast.success("Friend request sent");
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.response?.data || e.message || "Failed to send request");
        } finally {
            setActionLoading(false);
        }
    };

    const handleRemoveFriend = async () => {
        if (!userId) return;
        try {
            setActionLoading(true);
            await friendService.deleteFriend(userId);
            toast.info("Friend removed");
            setIsFriend(false);
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.response?.data || e.message || "Failed to remove friend");
        } finally {
            setActionLoading(false);
        }
    };

    const profileRoute = user?.nickname ? `/${user.nickname.replace(/^@/, "")}` : undefined;

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
        >
            <div className="absolute inset-0" onClick={onClose} />

            <div className="bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl w-full max-w-xl max-h-[90dvh] overflow-hidden flex flex-col relative z-10 shadow-2xl border border-slate-200/80 dark:border-slate-800">
                {/* Close button */}
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors z-20"
                    aria-label="Close profile"
                >
                    <X size={18} />
                </button>

                <div className="overflow-y-auto flex-1 custom-scrollbar">
                    {/* Clean Header */}
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-start gap-4 pr-8">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 ring-2 ring-slate-200 dark:ring-slate-700 shrink-0">
                                {user?.profile ? (
                                    <img
                                        src={user.profile}
                                        alt={user.username}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-500 dark:text-slate-300 text-2xl font-bold">
                                        {user?.username?.[0]?.toUpperCase() || "U"}
                                    </div>
                                )}
                            </div>

                            <div className="min-w-0 flex-1">
                                <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                                    <span className="truncate">{user?.username || (loading ? "Loading..." : "User")}</span>
                                    {user?.verified && <VerifiedBadge size="md" />}
                                </h2>
                                {user?.nickname && (
                                    <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                                        {user.nickname}
                                    </p>
                                )}
                                {user?.bio && (
                                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                                        {user.bio}
                                    </p>
                                )}

                                <div className="flex items-center gap-2 mt-3 flex-wrap">
                                    {!isSelf && !loading && (
                                        isFriend ? (
                                            <button
                                                type="button"
                                                disabled={actionLoading}
                                                onClick={handleRemoveFriend}
                                                className="btn-secondary text-xs px-3 py-1.5 gap-1.5 hover:bg-rose-50 hover:text-rose-600"
                                            >
                                                <UserCheck className="w-3.5 h-3.5 text-emerald-500" /> Friends
                                            </button>
                                        ) : isPending ? (
                                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                                                <Clock className="w-3.5 h-3.5" /> Pending
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                disabled={actionLoading}
                                                onClick={handleAddFriend}
                                                className="btn text-xs px-3 py-1.5 gap-1.5"
                                            >
                                                <UserPlus className="w-3.5 h-3.5" /> Add friend
                                            </button>
                                        )
                                    )}

                                    {profileRoute && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onClose();
                                                navigate(profileRoute);
                                            }}
                                            className="btn-secondary text-xs px-3 py-1.5 gap-1.5"
                                        >
                                            <ExternalLink className="w-3.5 h-3.5" />
                                            Full profile
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Compact details row */}
                        {(user?.email || user?.phone || user?.address || user?.dob || user?.gender) && (
                            <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-4 text-xs text-slate-500 dark:text-slate-400">
                                {user.email && (
                                    <span className="flex items-center gap-1">
                                        <Mail className="w-3.5 h-3.5 text-slate-400" /> {user.email}
                                    </span>
                                )}
                                {user.phone && (
                                    <span className="flex items-center gap-1">
                                        <Phone className="w-3.5 h-3.5 text-slate-400" /> {user.phone}
                                    </span>
                                )}
                                {user.address && (
                                    <span className="flex items-center gap-1">
                                        <MapPin className="w-3.5 h-3.5 text-slate-400" /> {user.address}
                                    </span>
                                )}
                                {user.dob && (
                                    <span className="flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5 text-slate-400" /> {user.dob}
                                    </span>
                                )}
                                {user.gender && (
                                    <span className="flex items-center gap-1">
                                        <User className="w-3.5 h-3.5 text-slate-400" />
                                        {user.gender === "M" ? "Male" : user.gender === "F" ? "Female" : user.gender}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Posts */}
                    <div className="p-5 space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                Posts
                            </h3>
                            <span className="text-xs text-slate-400 tabular-nums">
                                {posts.length}
                            </span>
                        </div>

                        {loading ? (
                            <div className="space-y-3 animate-pulse">
                                <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                                <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                            </div>
                        ) : posts.length === 0 ? (
                            <p className="text-center py-8 text-sm text-slate-400">
                                No posts yet.
                            </p>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {posts.map((post) => {
                                    const previewMedia = post.images?.[0] || post.image;
                                    return (
                                        <button
                                            key={post.id}
                                            type="button"
                                            onClick={() => {
                                                if (onOpenPost) {
                                                    onOpenPost(post);
                                                } else {
                                                    onClose();
                                                    navigate(`/posts/${post.id}`);
                                                }
                                            }}
                                            className="w-full text-left py-3.5 first:pt-1 flex items-start gap-3 hover:opacity-85 transition-opacity"
                                        >
                                            <div className="flex-1 min-w-0 space-y-1">
                                                <div className="flex items-baseline justify-between gap-2">
                                                    <h4 className="font-semibold text-slate-900 dark:text-white text-sm truncate">
                                                        {post.title || "Untitled"}
                                                    </h4>
                                                    <span className="text-[11px] text-slate-400 shrink-0">
                                                        {post.createdAt}
                                                    </span>
                                                </div>
                                                {post.content && (
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                                        {post.content}
                                                    </p>
                                                )}
                                                <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-1">
                                                    <span className="flex items-center gap-1">
                                                        <Heart
                                                            className={`w-3 h-3 ${
                                                                post.likeByMe ? "text-rose-500 fill-rose-500" : ""
                                                            }`}
                                                        />
                                                        {post.like || 0}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <MessageSquare className="w-3 h-3" />
                                                        {post.comments?.length || 0}
                                                    </span>
                                                </div>
                                            </div>

                                            {previewMedia && (
                                                <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                                                    {isVideoUrl(previewMedia) ? (
                                                        <video
                                                            className="w-full h-full object-cover"
                                                            preload="metadata"
                                                            muted
                                                        >
                                                            <source src={previewMedia} />
                                                        </video>
                                                    ) : (
                                                        <img
                                                            src={previewMedia}
                                                            alt={post.title}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    )}
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserProfileModal;
