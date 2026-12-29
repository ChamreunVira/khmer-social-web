import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { friendService } from "../service/friendService";
import { postService } from "../service/PostService";
import { toast } from "react-toastify";
import type { PostResponse } from "../types/post";
import type { FriendResponse, FriendSenderResponse } from "../types/friend";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import PostCard from "../components/PostCard.tsx";
import { AppContextProvider } from "../context/AppContext";
import PostModelPost from "../components/PostModel.tsx";
import Friends from "../components/Friends.tsx";
import UserProfileModal from "../components/ProfileModal.tsx";
import StoriesBar from "../components/StoriesBar";
import { useNavigate } from "react-router-dom";
import {
    ImagePlus,
    Inbox,
    RefreshCw,
    Search,
    Users,
    X,
} from "lucide-react";
import { invalidateFeed, removeCachedPost } from "../lib/postCache";

type FeedTab = "all" | "friends" | "popular" | "media";

const PostSkeleton = () => (
    <div className="px-4 sm:px-5 py-5 border-b border-slate-200 dark:border-slate-800 animate-pulse flex gap-3">
        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
        <div className="flex-1 space-y-2.5">
            <div className="h-3.5 w-36 bg-slate-200 dark:bg-slate-800 rounded-sm" />
            <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
            <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-800/70 rounded-sm" />
            <div className="h-44 w-full bg-slate-100 dark:bg-slate-800/70 rounded-md mt-2" />
        </div>
    </div>
);

const FEED_PAGE_SIZE = 10;

const Home = () => {
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [friends, setFriends] = useState<FriendResponse[]>([]);
    const [pending, setPending] = useState<FriendSenderResponse[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [isFriendsOpen, setIsFriendsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<FeedTab>("all");

    const searchInputRef = useRef<HTMLInputElement>(null);
    const feedEndRef = useRef<HTMLDivElement>(null);
    const pageRef = useRef(0);
    const loadingMoreRef = useRef(false);
    const context = useContext(AppContextProvider);
    const userProfile = context?.userProfile ?? null;
    const isPostModelOpen = context?.isPostModelOpen ?? false;
    const setIsPostModelOpen = context?.setIsPostModelOpen;
    const searchQuery = context?.searchQuery ?? "";
    const setSearchQuery = context?.setSearchQuery;

    const navigate = useNavigate();

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    const handleFetchPost = async () => {
        setLoading(true);
        pageRef.current = 0;
        setHasMore(true);
        try {
            const response = await postService.getPage(0, FEED_PAGE_SIZE);
            if (!response.success) throw new Error(response.message || "Unable to load posts");
            const nextPosts = response.data ?? [];
            setPosts(nextPosts);
            pageRef.current = 1;
            setHasMore(nextPosts.length === FEED_PAGE_SIZE);
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.message || "Failed to load posts.");
        } finally {
            setLoading(false);
        }
    };

    const loadMorePosts = async () => {
        if (loadingMoreRef.current || loading || !hasMore) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
        try {
            const response = await postService.getPage(pageRef.current, FEED_PAGE_SIZE);
            if (!response.success) throw new Error(response.message || "Unable to load more posts");
            const nextPosts = response.data ?? [];
            setPosts((current) => [...current, ...nextPosts.filter((post) => !current.some((item) => item.id === post.id))]);
            pageRef.current += 1;
            setHasMore(nextPosts.length === FEED_PAGE_SIZE);
        } catch (e: any) {
            toast.error(e?.response?.data?.message || e?.message || "Failed to load more posts.");
        } finally {
            loadingMoreRef.current = false;
            setLoadingMore(false);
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
        const target = feedEndRef.current;
        if (!target || !hasMore || loading || loadingMore) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) void loadMorePosts();
        }, { rootMargin: "500px 0px" });
        observer.observe(target);
        return () => observer.disconnect();
    }, [hasMore, loading, loadingMore]);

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
        } else if (activeTab === "popular") {
            list.sort((a, b) => (b.like || 0) - (a.like || 0));
        }

        return list;
    }, [posts, searchQuery, activeTab, friendUserIds, userProfile?.id]);

    const profileRoute = userProfile?.nickname
        ? `/${userProfile.nickname.replace(/^@/, "")}`
        : "/profile/edit";

    const tabs: { id: FeedTab; label: string }[] = [
        { id: "all", label: "For you" },
        { id: "friends", label: "Friends" },
        { id: "popular", label: "Popular" },
        { id: "media", label: "Media" },
    ];

    return (
        <main className="min-h-screen w-full bg-white dark:bg-slate-950">
            {/* Compact Mobile Header (desktop uses left rail) */}
            <Navbar onOpenFriends={() => setIsFriendsOpen(true)} className="lg:hidden" />

            <div className="max-w-[1320px] mx-auto flex justify-center min-h-screen">
                {/* Left Navigation Rail */}
                <aside className="hidden lg:block w-60 xl:w-64 sticky top-0 h-screen shrink-0">
                    <Sidebar />
                </aside>

                {/* Center Feed Stream (hairline framed) */}
                <section className="flex-1 max-w-[660px] min-w-0 lg:border-x border-slate-200 dark:border-slate-800 min-h-screen flex flex-col">
                    {/* Sticky Underline Tab Bar */}
                    <div className="sticky top-14 lg:top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 flex items-center">
                        <div className="flex flex-1 overflow-x-auto custom-scrollbar">
                            {tabs.map((tab) => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`relative flex-1 min-w-[78px] py-3.5 text-sm font-medium transition-colors whitespace-nowrap hover:bg-slate-50 dark:hover:bg-slate-900 ${
                                            isActive
                                                ? "text-slate-900 dark:text-white font-semibold"
                                                : "text-slate-500 dark:text-slate-400"
                                        }`}
                                    >
                                        {tab.label}
                                        {isActive && (
                                            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-[3px] bg-indigo-600 rounded-t-sm" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => {
                                invalidateFeed();
                                handleFetchPost();
                            }}
                            className="shrink-0 px-3 py-3 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors disabled:opacity-50"
                            title="Refresh feed"
                            aria-label="Refresh feed"
                        >
                            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
                        </button>
                    </div>

                    {/* Inline Composer */}
                    <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                        <div className="flex items-start gap-3">
                            <button
                                type="button"
                                onClick={() => navigate(profileRoute)}
                                className="shrink-0 mt-0.5"
                                aria-label="Go to profile"
                            >
                                {userProfile?.profile ? (
                                    <img
                                        src={userProfile.profile}
                                        alt={userProfile.username}
                                        className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center font-semibold text-xs border border-slate-200 dark:border-slate-700">
                                        {userProfile?.username?.[0]?.toUpperCase() || "U"}
                                    </div>
                                )}
                            </button>

                            <div className="flex-1 min-w-0 space-y-3">
                                <button
                                    type="button"
                                    onClick={() => setIsPostModelOpen?.(true)}
                                    className="w-full text-left py-2 text-[15px] text-slate-400 hover:text-slate-500 dark:hover:text-slate-300 transition-colors"
                                >
                                    What's happening{userProfile?.username ? `, ${userProfile.username.split(" ")[0]}` : ""}?
                                </button>

                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                                    <button
                                        type="button"
                                        onClick={() => setIsPostModelOpen?.(true)}
                                        className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 px-2.5 py-1.5 -ml-2 rounded-md transition-colors"
                                    >
                                        <ImagePlus size={16} />
                                        <span>Add media</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsPostModelOpen?.(true)}
                                        className="btn px-4 py-1.5 text-xs font-semibold"
                                    >
                                        Post
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Mobile Stories */}
                    <div className="xl:hidden px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                        <StoriesBar />
                    </div>

                    {/* Feed Stream */}
                    <div className="flex-1 flex flex-col">
                        {loading && posts.length === 0 ? (
                            <>
                                <PostSkeleton />
                                <PostSkeleton />
                            </>
                        ) : filteredPosts.length > 0 ? (
                            filteredPosts.map((post) => (
                                <PostCard
                                    key={post.id}
                                    variant="stream"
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
                            <div className="text-center py-20 px-6">
                                <div className="w-10 h-10 rounded-md bg-slate-100 dark:bg-slate-900 text-slate-400 flex items-center justify-center mx-auto mb-3 border border-slate-200 dark:border-slate-800">
                                    <Inbox size={18} />
                                </div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {searchQuery
                                        ? `No results for "${searchQuery}"`
                                        : activeTab === "friends"
                                        ? "No posts from friends yet"
                                        : activeTab === "media"
                                        ? "No media posts yet"
                                        : "No posts yet"}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                    {activeTab !== "all"
                                        ? "Switch back to For you to see all posts."
                                        : "Be the first to start a conversation."}
                                </p>
                                {activeTab !== "all" ? (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("all")}
                                        className="btn-secondary mt-4 text-xs"
                                    >
                                        View all posts
                                    </button>
                                ) : null}
                            </div>
                        )}
                        {posts.length > 0 && hasMore ? (
                            <div ref={feedEndRef} className="py-5" aria-live="polite">
                                {loadingMore ? (
                                    <div className="px-4 sm:px-5"><PostSkeleton /></div>
                                ) : (
                                    <span className="sr-only">Scroll to load more posts</span>
                                )}
                            </div>
                        ) : null}
                    </div>
                </section>

                {/* Right Discovery Rail */}
                <aside className="hidden xl:flex w-80 flex-col gap-4 py-4 px-5 sticky top-0 h-screen overflow-y-auto custom-scrollbar shrink-0">
                    {/* Search */}
                    <div className="relative">
                        <Search
                            size={15}
                            className="text-slate-400 absolute top-1/2 left-3 -translate-y-1/2 pointer-events-none"
                        />
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery?.(e.target.value)}
                            className="w-full h-9 pl-9 pr-12 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-400 outline-none transition-colors"
                            placeholder="Search people or posts..."
                        />
                        {searchQuery ? (
                            <button
                                type="button"
                                onClick={() => setSearchQuery?.("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                                aria-label="Clear search"
                            >
                                <X size={14} />
                            </button>
                        ) : (
                            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-sm pointer-events-none">
                                ⌘K
                            </kbd>
                        )}
                    </div>

                    {/* Stories Module */}
                    <StoriesBar />

                    {/* Friends / People Module */}
                    <Friends onSelectUser={(id) => setSelectedUserId(id)} />

                    <p className="text-[11px] text-slate-400 px-1 pb-4">
                        khsocial &middot; &copy; 2026
                    </p>
                </aside>
            </div>

            {isPostModelOpen && (
                <PostModelPost
                    onPostCreated={() => {
                        invalidateFeed();
                        handleFetchPost();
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
                        className="max-h-[88dvh] w-full overflow-y-auto bg-white dark:bg-slate-950 border-t sm:border border-slate-200 dark:border-slate-800 p-4 sm:max-h-[80vh] sm:max-w-lg sm:rounded-md custom-scrollbar"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="mb-3 flex items-center justify-between px-1">
                            <h2
                                id="friends-drawer-title"
                                className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2"
                            >
                                <Users size={16} className="text-slate-500" />
                                People
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsFriendsOpen(false)}
                                className="rounded-sm p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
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
