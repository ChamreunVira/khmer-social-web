import { useContext, useEffect, useMemo, useState } from "react";
import { friendService } from "../service/friendService";
import { toast } from "react-toastify";
import type { PostResponse } from "../types/post";
import type { FriendResponse, FriendSenderResponse } from "../types/friend";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import PostCard from "../components/PostCard.tsx";
import Profile from "../components/Profile";
import { AppContextProvider } from "../context/AppContext";
import PostModelPost from "../components/PostModel.tsx";
import Friends from "../components/Friends.tsx";
import UserProfileModal from "../components/ProfileModal.tsx";
import StoriesBar from "../components/StoriesBar";
import { useNavigate } from "react-router-dom";
import {
    Bookmark,
    Flame,
    Image as ImageIcon,
    ImagePlus,
    Inbox,
    LayoutGrid,
    PenSquare,
    RefreshCw,
    Search,
    Users,
    X,
} from "lucide-react";
import { getCachedFeed, invalidateFeed, removeCachedPost } from "../lib/postCache";

type FeedTab = "all" | "friends" | "popular" | "media" | "saved";

const PostSkeleton = () => (
    <div className="card p-5 animate-pulse space-y-4">
        <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-2 flex-1">
                <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded-sm" />
                <div className="h-2.5 w-20 bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
            </div>
        </div>
        <div className="space-y-2">
            <div className="h-4 w-2/3 bg-slate-200 dark:bg-slate-800 rounded-sm" />
            <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
            <div className="h-3 w-5/6 bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
        </div>
        <div className="h-52 w-full bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
    </div>
);

const Home = () => {
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [friends, setFriends] = useState<FriendResponse[]>([]);
    const [pending, setPending] = useState<FriendSenderResponse[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [isFriendsOpen, setIsFriendsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<FeedTab>("all");

    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const isPostModelOpen = context?.isPostModelOpen ?? false;
    const setIsPostModelOpen = context?.setIsPostModelOpen;
    const searchQuery = context?.searchQuery ?? "";
    const setSearchQuery = context?.setSearchQuery;
    const savedPostIds = context?.savedPostIds ?? [];

    const navigate = useNavigate();

    const handleFetchPost = async (force = false) => {
        setLoading(true);
        try {
            const nextPosts = await getCachedFeed(force);
            setPosts(nextPosts);
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.message || "Failed to load posts.");
        } finally {
            setLoading(false);
        }
    };

    const fetchFriendsData = async () => {
        if (!userProfile?.id) return;
        try {
            const [friendList, pendingList] = await Promise.all([
                friendService.getFriends(userProfile.id),
                friendService.getPending(userProfile.id),
            ]);
            setFriends(friendList || []);
            setPending(pendingList || []);
        } catch (e) {
            console.error("Error loading friend relations:", e);
        }
    };

    useEffect(() => {
        handleFetchPost();
    }, []);

    useEffect(() => {
        if (userProfile?.id) {
            fetchFriendsData();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userProfile?.id]);

    const friendUserIds = useMemo(() => friends.map((f) => f.userId), [friends]);
    const pendingSenderIds = useMemo(() => pending.map((p) => p.sender.userId), [pending]);

    const filteredPosts = useMemo(() => {
        let list = [...posts];

        if (searchQuery && searchQuery.trim() !== "") {
            const q = searchQuery.toLowerCase();
            list = list.filter(
                (post) =>
                    post.title?.toLowerCase().includes(q) ||
                    post.content?.toLowerCase().includes(q) ||
                    post.author?.username?.toLowerCase().includes(q)
            );
        }

        if (activeTab === "friends") {
            list = list.filter(
                (post) =>
                    post.author?.userId === userProfile?.id ||
                    (!!post.author?.userId && friendUserIds.includes(post.author.userId))
            );
        } else if (activeTab === "media") {
            list = list.filter((post) => Boolean(post.image || (post.images && post.images.length > 0)));
        } else if (activeTab === "saved") {
            list = list.filter((post) => savedPostIds.includes(post.id));
        } else if (activeTab === "popular") {
            list.sort((a, b) => (b.like || 0) - (a.like || 0));
        }

        return list;
    }, [posts, searchQuery, activeTab, friendUserIds, userProfile?.id, savedPostIds]);

    const profileRoute = userProfile?.nickname
        ? `/${userProfile.nickname.replace(/^@/, "")}`
        : "/profile/edit";

    const tabs: { id: FeedTab; label: string; icon: React.ReactNode }[] = [
        { id: "all", label: "All", icon: <LayoutGrid size={13} /> },
        { id: "friends", label: "Friends", icon: <Users size={13} /> },
        { id: "popular", label: "Popular", icon: <Flame size={13} /> },
        { id: "media", label: "Media", icon: <ImageIcon size={13} /> },
        { id: "saved", label: "Saved", icon: <Bookmark size={13} /> },
    ];

    return (
        <main className="min-h-screen w-full bg-slate-50 dark:bg-slate-950">
            <Navbar onOpenFriends={() => setIsFriendsOpen(true)} />

            <section className="flex justify-center gap-4 lg:gap-5 app-container pt-4 pb-12">
                {/* Left Sidebar */}
                <aside className="hidden lg:flex w-60 xl:w-64 flex-col gap-3 sticky top-[4.5rem] h-fit shrink-0">
                    <Profile onOpenProfile={(id) => setSelectedUserId(id)} />
                    <Sidebar />
                </aside>

                {/* Main Feed */}
                <div className="flex-1 max-w-2xl w-full mx-auto flex flex-col gap-3.5 min-w-0">
                    {/* Mobile Search */}
                    <div className="relative md:hidden">
                        <Search
                            size={15}
                            className="text-slate-400 absolute top-1/2 left-3 -translate-y-1/2 pointer-events-none"
                        />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery?.(e.target.value)}
                            className="w-full h-9 pl-9 pr-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-slate-400 outline-none"
                            placeholder="Search posts or creators..."
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery?.("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                aria-label="Clear search"
                            >
                                <X size={14} />
                            </button>
                        )}
                    </div>

                    {/* Stories Bar */}
                    <StoriesBar />

                    {/* Create Post Composer */}
                    <div className="card p-3.5 space-y-3">
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => navigate(profileRoute)}
                                className="shrink-0"
                                aria-label="Go to profile"
                            >
                                {userProfile?.profile ? (
                                    <img
                                        src={userProfile.profile}
                                        alt={userProfile.username}
                                        className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                    />
                                ) : (
                                    <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center font-semibold text-xs border border-slate-200 dark:border-slate-700">
                                        {userProfile?.username?.[0]?.toUpperCase() || "U"}
                                    </div>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsPostModelOpen?.(true)}
                                className="flex-1 text-left bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-colors rounded-md px-3.5 py-2 text-slate-500 dark:text-slate-400 text-sm"
                            >
                                Write a post{userProfile?.username ? `, ${userProfile.username}` : ""}...
                            </button>
                        </div>
                        <div className="flex justify-between items-center pt-2.5 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setIsPostModelOpen?.(true)}
                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                            >
                                <ImagePlus size={15} className="text-emerald-600 dark:text-emerald-500" />
                                <span>Photo / Video</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsPostModelOpen?.(true)}
                                className="btn px-3.5 py-1.5 text-xs gap-1.5"
                            >
                                <PenSquare size={13} />
                                <span>New Post</span>
                            </button>
                        </div>
                    </div>

                    {/* Feed Filter Tabs + Refresh */}
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border transition-colors ${
                                            isActive
                                                ? "bg-indigo-600 text-white border-indigo-600"
                                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600"
                                        }`}
                                    >
                                        {tab.icon}
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => {
                                invalidateFeed();
                                handleFetchPost(true);
                            }}
                            className="shrink-0 p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 transition-colors disabled:opacity-50"
                            title="Refresh feed"
                            aria-label="Refresh feed"
                        >
                            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                        </button>
                    </div>

                    {/* Posts Feed */}
                    <div className="flex flex-col gap-3.5">
                        {loading && posts.length === 0 ? (
                            <>
                                <PostSkeleton />
                                <PostSkeleton />
                            </>
                        ) : filteredPosts.length > 0 ? (
                            filteredPosts.map((post) => (
                                <PostCard
                                    key={post.id}
                                    profile={userProfile!}
                                    id={post.id}
                                    title={post.title}
                                    content={post.content}
                                    image={post.image}
                                    images={post.images}
                                    author={post.author}
                                    comments={post.comments}
                                    like={post.like}
                                    likeByMe={post.likeByMe}
                                    createdAt={post.createdAt}
                                    updatedAt={post.updatedAt}
                                    currentUserId={userProfile?.id}
                                    isFriend={!!post.author?.userId && friendUserIds.includes(post.author.userId)}
                                    isPending={!!post.author?.userId && pendingSenderIds.includes(post.author.userId)}
                                    onDeleted={(postId) => {
                                        removeCachedPost(postId);
                                        setPosts((currentPosts) =>
                                            currentPosts.filter((currentPost) => currentPost.id !== postId)
                                        );
                                    }}
                                    onUpdated={(postId, changes) => {
                                        setPosts((currentPosts) =>
                                            currentPosts.map((currentPost) =>
                                                currentPost.id === postId
                                                    ? { ...currentPost, ...changes }
                                                    : currentPost
                                            )
                                        );
                                    }}
                                />
                            ))
                        ) : (
                            <div className="card text-center py-14 px-6">
                                <div className="w-10 h-10 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3 border border-slate-200 dark:border-slate-700">
                                    <Inbox size={18} />
                                </div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {searchQuery
                                        ? `No results for "${searchQuery}"`
                                        : activeTab === "friends"
                                        ? "No posts from friends yet"
                                        : activeTab === "media"
                                        ? "No media posts yet"
                                        : activeTab === "saved"
                                        ? "No saved posts yet"
                                        : "No posts yet"}
                                </h3>
                                {activeTab !== "all" ? (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("all")}
                                        className="btn-secondary mt-4 text-xs gap-1.5"
                                    >
                                        <LayoutGrid size={13} />
                                        View all posts
                                    </button>
                                ) : !searchQuery ? (
                                    <button
                                        type="button"
                                        onClick={() => setIsPostModelOpen?.(true)}
                                        className="btn mt-4 text-xs gap-1.5"
                                    >
                                        <PenSquare size={13} />
                                        Create post
                                    </button>
                                ) : null}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Sidebar */}
                <aside className="hidden xl:flex w-76 flex-col gap-3 sticky top-[4.5rem] h-fit shrink-0">
                    <Friends onSelectUser={(id) => setSelectedUserId(id)} />
                    <p className="text-[11px] text-slate-400 text-center pt-1 pb-4">
                        &copy; 2026 KH SOCIAL
                    </p>
                </aside>
            </section>

            {isPostModelOpen && (
                <PostModelPost
                    onPostCreated={() => {
                        invalidateFeed();
                        handleFetchPost(true);
                    }}
                />
            )}

            {isFriendsOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-end bg-slate-950/50 xl:hidden sm:items-center sm:justify-center"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="friends-drawer-title"
                    onClick={() => setIsFriendsOpen(false)}
                >
                    <div
                        className="max-h-[88dvh] w-full overflow-y-auto bg-slate-50 dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 p-4 sm:max-h-[80vh] sm:max-w-lg sm:rounded-md custom-scrollbar"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="mb-3 flex items-center justify-between px-1">
                            <h2
                                id="friends-drawer-title"
                                className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2"
                            >
                                <Users size={16} className="text-slate-500" />
                                Friends
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsFriendsOpen(false)}
                                className="rounded-sm p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                                aria-label="Close friends"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <Friends
                            onSelectUser={(id) => {
                                setSelectedUserId(id);
                                setIsFriendsOpen(false);
                            }}
                        />
                    </div>
                </div>
            )}

            {selectedUserId && (
                <UserProfileModal
                    userId={selectedUserId}
                    onClose={() => setSelectedUserId(null)}
                />
            )}
        </main>
    );
};

export default Home;
