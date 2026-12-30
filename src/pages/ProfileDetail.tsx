import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Calendar,
    Clock,
    Grid3X3,
    Image as ImageIcon,
    Inbox,
    Mail,
    MapPin,
    Pencil,
    Phone,
    User,
    UserCheck,
    UserPlus,
} from "lucide-react";
import { toast } from "react-toastify";
import type { ProfileResponse } from "../types/auth";
import type { PostResponse } from "../types/post";
import { userService } from "../service/userService";
import { postService } from "../service/PostService";
import { friendService } from "../service/friendService";
import { AppContextProvider } from "../context/appContext";
import Navbar from "../components/Navbar";
import PostCard from "../components/PostCard";
import PostMediaGallery from "../components/PostMediaGallery";
import VerifiedBadge from "../components/VerifiedBadge";
import { removeCachedPost } from "../lib/postCache";
import {
    absoluteUrl,
    DEFAULT_IMAGE_PATH,
    stripNicknameAt,
    truncateText,
    useSeo,
} from "../lib/seo";

type ProfileTab = "posts" | "media";

const ProfileDetail = () => {
    const { nickname } = useParams<{ nickname: string }>();
    const navigate = useNavigate();
    const context = useContext(AppContextProvider);
    const currentUser = context?.userProfile ?? null;

    const [profileData, setProfileData] = useState<ProfileResponse | null>(null);
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [notFound, setNotFound] = useState<boolean>(false);
    const [isFriend, setIsFriend] = useState<boolean>(false);
    const [isPending, setIsPending] = useState<boolean>(false);
    const [actionLoading, setActionLoading] = useState<boolean>(false);
    const [activeTab, setActiveTab] = useState<ProfileTab>("posts");

    const normalizedParam = nickname?.replace(/^@/, "").toLowerCase();
    const normalizedCurrent = currentUser?.nickname?.replace(/^@/, "").toLowerCase();
    const isSelf =
        (!!currentUser?.id && !!profileData?.id && currentUser.id === profileData.id) ||
        (!!normalizedCurrent && !!normalizedParam && normalizedCurrent === normalizedParam);

    useEffect(() => {
        let active = true;

        const fetchProfile = async () => {
            if (!nickname) return;
            try {
                setLoading(true);
                setNotFound(false);

                const response = await userService.getByNickname(nickname);
                if (!active) return;

                if (!response.success || !response.data) {
                    setNotFound(true);
                    return;
                }
                const profile = response.data;
                setProfileData(profile);

                const userId = profile.id;
                const [postsRes, friendsList] = await Promise.all([
                    userId ? postService.getPostsByUserId(userId) : Promise.resolve({ data: [] }),
                    userId && currentUser?.id
                        ? friendService.getFriends(currentUser.id)
                        : Promise.resolve([]),
                ]);

                if (!active) return;
                if (postsRes?.data) setPosts(postsRes.data);
                if (Array.isArray(friendsList)) {
                    setIsFriend(friendsList.some((f) => f.userId === userId));
                }
            } catch (err: any) {
                if (!active) return;
                console.error("Failed to fetch user profile:", err.message);
                setNotFound(true);
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchProfile();
        return () => {
            active = false;
        };
    }, [nickname, currentUser?.id]);

    const handleAddFriend = async () => {
        if (!profileData?.id) return;
        try {
            setActionLoading(true);
            await friendService.sendRequest(profileData.id);
            setIsPending(true);
            toast.success("Friend request sent");
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.response?.data || e.message || "Failed to send request");
        } finally {
            setActionLoading(false);
        }
    };

    const handleRemoveFriend = async () => {
        if (!profileData?.id) return;
        try {
            setActionLoading(true);
            await friendService.deleteFriend(profileData.id);
            toast.info("Friend removed");
            setIsFriend(false);
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.response?.data || e.message || "Failed to remove friend");
        } finally {
            setActionLoading(false);
        }
    };

    const mediaPosts = useMemo(
        () => posts.filter((p) => Boolean(p.image || (p.images && p.images.length > 0))),
        [posts]
    );

    const totalLikes = useMemo(
        () => posts.reduce((sum, p) => sum + (p.like || 0), 0),
        [posts]
    );

    const profileHandle = stripNicknameAt(profileData?.nickname) || stripNicknameAt(nickname);
    const profileTitle = profileData
        ? `${profileData.username}${profileHandle ? ` (@${profileHandle})` : ""}`
        : "Profile";
    const profileDescription = profileData
        ? profileData.bio?.trim() ||
          `Explore ${profileData.username}'s posts, photos, and connections on khsocial.`
        : "View a creator's profile, posts, and photos on khsocial.";

    useSeo({
        title: profileTitle,
        description: truncateText(profileDescription, 160),
        path: profileHandle ? `/${profileHandle}` : `/profile`,
        image: profileData?.profile || DEFAULT_IMAGE_PATH,
        imageAlt: profileData ? `${profileData.username} on khsocial` : "khsocial profile",
        type: "profile",
        noindex: notFound,
        jsonLd:
            profileData && !notFound
                ? [
                      {
                          "@context": "https://schema.org",
                          "@type": "ProfilePage",
                          url: absoluteUrl(`/${profileHandle}`),
                          mainEntity: {
                              "@type": "Person",
                              name: profileData.username,
                              ...(profileData.nickname
                                  ? { alternateName: profileData.nickname }
                                  : {}),
                              ...(profileData.bio ? { description: profileData.bio } : {}),
                              ...(profileData.profile
                                  ? { image: absoluteUrl(profileData.profile) }
                                  : {}),
                          },
                      },
                  ]
                : undefined,
    });

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
                <Navbar />
                <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 animate-pulse space-y-5">
                    <div className="card overflow-hidden">
                        <div className="h-36 sm:h-44 bg-slate-200 dark:bg-slate-800" />
                        <div className="px-6 pb-6">
                            <div className="w-24 h-24 rounded-full bg-slate-300 dark:bg-slate-700 border-4 border-white dark:border-slate-900 -mt-12" />
                            <div className="h-6 w-40 bg-slate-200 dark:bg-slate-800 rounded-md mt-3" />
                            <div className="h-4 w-28 bg-slate-100 dark:bg-slate-800/70 rounded-md mt-2" />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (notFound || !profileData) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
                <Navbar />
                <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
                        <User className="w-6 h-6 text-slate-400" />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                        User not found
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        No profile exists for "{nickname}".
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate("/")}
                        className="btn-secondary mt-5 text-sm gap-1.5"
                    >
                        <ArrowLeft size={15} />
                        Back to feed
                    </button>
                </div>
            </div>
        );
    }

    const user = profileData;
    const hasDetails = Boolean(user.email || user.phone || user.dob || user.gender || user.address);

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
            <Navbar />

            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-14 space-y-5">
                {/* Profile Header Card */}
                <div className="card overflow-hidden">
                    {/* Subtle neutral cover */}
                    <div className="h-32 sm:h-40 bg-slate-200 dark:bg-slate-800 relative">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="absolute top-3.5 left-3.5 p-2 rounded-full bg-white/85 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 transition-colors shadow-sm"
                            aria-label="Go back"
                        >
                            <ArrowLeft size={17} />
                        </button>
                    </div>

                    <div className="px-5 sm:px-7 pb-5">
                        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between -mt-12 sm:-mt-14 mb-4 gap-3">
                            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 ring-4 ring-white dark:ring-slate-900 shadow-md shrink-0">
                                {user.profile ? (
                                    <img
                                        src={user.profile}
                                        alt={user.username}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-500 dark:text-slate-300 text-3xl font-bold">
                                        {user.username?.[0]?.toUpperCase() || "U"}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                {isSelf ? (
                                    <button
                                        type="button"
                                        onClick={() => navigate("/profile/edit")}
                                        className="btn-secondary text-sm gap-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    >
                                        <Pencil className="w-4 h-4" /> Edit profile
                                    </button>
                                ) : isFriend ? (
                                    <button
                                        type="button"
                                        disabled={actionLoading}
                                        onClick={handleRemoveFriend}
                                        className="btn-secondary text-sm gap-2 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                                    >
                                        <UserCheck className="w-4 h-4 text-emerald-500" /> Friends
                                    </button>
                                ) : isPending ? (
                                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                                        <Clock className="w-4 h-4" /> Pending
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={actionLoading}
                                        onClick={handleAddFriend}
                                        className="btn text-sm gap-2"
                                    >
                                        <UserPlus className="w-4 h-4" /> Add friend
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                                <span>{user.username}</span>
                                {user.verified && <VerifiedBadge size="md" />}
                            </h1>
                            {user.nickname && (
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                    {user.nickname}
                                </p>
                            )}
                            {user.bio && (
                                <p className="text-sm text-slate-700 dark:text-slate-300 pt-1.5 leading-relaxed max-w-2xl">
                                    {user.bio}
                                </p>
                            )}
                        </div>

                        {/* Simple numeric summary */}
                        <div className="flex items-center gap-5 mt-4 text-sm">
                            <div>
                                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                    {posts.length}
                                </span>{" "}
                                <span className="text-slate-500 dark:text-slate-400">
                                    {posts.length === 1 ? "post" : "posts"}
                                </span>
                            </div>
                            <div>
                                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                    {totalLikes}
                                </span>{" "}
                                <span className="text-slate-500 dark:text-slate-400">
                                    {totalLikes === 1 ? "like" : "likes"}
                                </span>
                            </div>
                            <div>
                                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                    {mediaPosts.length}
                                </span>{" "}
                                <span className="text-slate-500 dark:text-slate-400">media</span>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex items-center gap-1 mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 -mb-2">
                            <button
                                type="button"
                                onClick={() => setActiveTab("posts")}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                                    activeTab === "posts"
                                        ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                }`}
                            >
                                <Grid3X3 size={15} />
                                Posts
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab("media")}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl transition-colors ${
                                    activeTab === "media"
                                        ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                }`}
                            >
                                <ImageIcon size={15} />
                                Media
                            </button>
                        </div>
                    </div>
                </div>

                {/* Two-Column Content */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left: About */}
                    <aside className="lg:col-span-4 space-y-4">
                        <div className="card p-5 space-y-3">
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                About
                            </h2>
                            {hasDetails ? (
                                <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                                    {user.email && (
                                        <li className="flex items-center gap-2.5 min-w-0">
                                            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                                            <span className="truncate">{user.email}</span>
                                        </li>
                                    )}
                                    {user.phone && (
                                        <li className="flex items-center gap-2.5">
                                            <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                                            <span>{user.phone}</span>
                                        </li>
                                    )}
                                    {user.address && (
                                        <li className="flex items-center gap-2.5">
                                            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                                            <span>{user.address}</span>
                                        </li>
                                    )}
                                    {user.dob && (
                                        <li className="flex items-center gap-2.5">
                                            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                                            <span>{user.dob}</span>
                                        </li>
                                    )}
                                    {user.gender && (
                                        <li className="flex items-center gap-2.5">
                                            <User className="w-4 h-4 text-slate-400 shrink-0" />
                                            <span>
                                                {user.gender === "M"
                                                    ? "Male"
                                                    : user.gender === "F"
                                                    ? "Female"
                                                    : user.gender}
                                            </span>
                                        </li>
                                    )}
                                </ul>
                            ) : (
                                <p className="text-sm text-slate-400">No details added yet.</p>
                            )}
                        </div>
                    </aside>

                    {/* Right: Posts / Media */}
                    <section className="lg:col-span-8 space-y-4">
                        {activeTab === "posts" ? (
                            posts.length === 0 ? (
                                <div className="card text-center py-14 px-6">
                                    <Inbox className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                                    <p className="text-sm text-slate-500 dark:text-slate-400">
                                        No posts yet.
                                    </p>
                                </div>
                            ) : (
                                posts.map((post) => (
                                    <PostCard
                                        key={post.id}
                                        {...post}
                                        currentUserProfile={currentUser}
                                        currentUserId={currentUser?.id}
                                        isFriend={isFriend}
                                        isPending={isPending}
                                        onDeleted={(postId) => {
                                            removeCachedPost(postId);
                                            setPosts((prev) => prev.filter((p) => p.id !== postId));
                                        }}
                                        onUpdated={(postId, changes) => {
                                            setPosts((prev) =>
                                                prev.map((p) =>
                                                    p.id === postId ? { ...p, ...changes } : p
                                                )
                                            );
                                        }}
                                    />
                                ))
                            )
                        ) : mediaPosts.length === 0 ? (
                            <div className="card text-center py-14 px-6">
                                <ImageIcon className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                    No photos or videos yet.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {mediaPosts.map((post) => (
                                    <div key={post.id} className="card p-3 space-y-2">
                                        <PostMediaGallery
                                            postId={post.id}
                                            images={post.images}
                                            image={post.image}
                                            title={post.title}
                                        />
                                        {post.title && (
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/posts/${post.id}`)}
                                                className="text-left text-sm font-medium text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-1 px-0.5"
                                            >
                                                {post.title}
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
};

export default ProfileDetail;
