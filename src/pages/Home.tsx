import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { friendService } from "../service/friendService";
import { postService } from "../service/PostService";
import type { PostResponse } from "../types/post";
import type { FriendResponse, FriendSenderResponse } from "../types/friend";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import BottomNav from "../components/BottomNav";
import PostCard from "../components/PostCard";
import Avatar from "../components/Avatar";
import { useAppContext } from "../context/appContext";
import CreatePostModal from "../components/CreatePostModal";
import Friends from "../components/Friends";
import UserProfileModal from "../components/ProfileModal";
import StoriesBar from "../components/StoriesBar";
import { useNavigate } from "react-router-dom";
import { ImagePlus, Inbox, Search, Users, X } from "lucide-react";
import { toast } from "react-toastify";
import { invalidateFeed, removeCachedPost } from "../lib/postCache";
import PostSkeleton from "../components/PostSkeleton";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useInfinitePosts } from "../hooks/useInfinitePosts";
import { useIntersectionObserver } from "../hooks/useIntersectionObserver";
import { getApiErrorMessage } from "../lib/apiError";
import { getDisplayName } from "../lib/format";
import {
    DEFAULT_DESCRIPTION,
    DEFAULT_IMAGE_ALT,
    DEFAULT_IMAGE_PATH,
    DEFAULT_TITLE,
    defaultWebsiteJsonLd,
    useSeo,
} from "../lib/seo";

type FeedTab = "all" | "friends" | "popular" | "media";

const FEED_PAGE_SIZE = 10;

const isAppleDevice =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
const SEARCH_SHORTCUT = isAppleDevice ? "⌘K" : "Ctrl K";

const Home = () => {
    const [friends, setFriends] = useState<FriendResponse[]>([]);
    const [pending, setPending] = useState<FriendSenderResponse[]>([]);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [isFriendsOpen, setIsFriendsOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<FeedTab>("all");
    const [composerFocused, setComposerFocused] = useState(false);
    const [composerText, setComposerText] = useState("");
    const [posting, setPosting] = useState(false);

    const searchInputRef = useRef<HTMLInputElement>(null);
    const {
        userProfile,
        isPostModelOpen,
        setIsPostModelOpen,
        searchQuery,
        setSearchQuery,
    } = useAppContext();
    const navigate = useNavigate();
    const debouncedSearchQuery = useDebouncedValue(searchQuery.trim(), 350);

    useSeo({
        title: DEFAULT_TITLE,
        description: DEFAULT_DESCRIPTION,
        path: "/",
        image: DEFAULT_IMAGE_PATH,
        imageAlt: DEFAULT_IMAGE_ALT,
        type: "website",
        jsonLd: defaultWebsiteJsonLd(),
    });

    const {
        posts,
        isInitialLoading,
        isLoadingMore,
        initialError,
        loadMoreError,
        hasMore,
        loadMore,
        reload,
        updatePost,
        removePost,
    } = useInfinitePosts(debouncedSearchQuery, FEED_PAGE_SIZE);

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

    useEffect(() => {
        if (!userProfile?.id) return;
        let active = true;

        Promise.all([
            friendService.getFriends(userProfile.id),
            friendService.getPending(userProfile.id),
        ])
            .then(([friendList, pendingList]) => {
                if (!active) return;
                setFriends(friendList || []);
                setPending(pendingList || []);
            })
            .catch((error: unknown) => {
                console.error("Error loading friend relations:", error);
            });

        return () => {
            active = false;
        };
    }, [userProfile?.id]);

    const handleLoadMore = useCallback(() => {
        void loadMore();
    }, [loadMore]);

    const loadMoreSentinelRef = useIntersectionObserver<HTMLDivElement>({
        enabled: hasMore && posts.length > 0 && !isInitialLoading && !isLoadingMore && !loadMoreError,
        rootMargin: "500px 0px",
        onIntersect: handleLoadMore,
    });

    const handleTabChange = useCallback(
        (tab: FeedTab) => {
            if (tab === activeTab) return;
            setActiveTab(tab);
            void reload();
        },
        [activeTab, reload]
    );

    const handlePostDeleted = useCallback(
        (postId: number) => {
            removeCachedPost(postId);
            removePost(postId);
        },
        [removePost]
    );

    const handlePostUpdated = useCallback(
        (postId: number, changes: Partial<PostResponse>) => {
            updatePost(postId, changes);
        },
        [updatePost]
    );

    const handlePostCreated = useCallback(() => {
        invalidateFeed();
        void reload();
    }, [reload]);

    const handleComposerSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = composerText.trim();
        if (!text || posting) return;
        try {
            setPosting(true);
            const form = new FormData();
            form.append("title", text.slice(0, 120));
            form.append("content", text.length > 120 ? text : "");
            const response = await postService.create(form);
            if (!response.success) throw new Error(response.message || "Failed to publish post.");
            setComposerText("");
            setComposerFocused(false);
            toast.success("Post published!");
            handlePostCreated();
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to publish post."));
        } finally {
            setPosting(false);
        }
    };

    const friendUserIds = useMemo(() => friends.map((f) => f.userId), [friends]);
    const pendingSenderIds = useMemo(() => pending.map((p) => p.sender.userId), [pending]);

    const filteredPosts = useMemo(() => {
        if (activeTab === "friends") {
            return posts.filter(
                (post) =>
                    post.author?.userId === userProfile?.id ||
                    (!!post.author?.userId && friendUserIds.includes(post.author.userId))
            );
        }
        if (activeTab === "media") {
            return posts.filter((post) => Boolean(post.image || (post.images && post.images.length > 0)));
        }
        if (activeTab === "popular") {
            return [...posts].sort((a, b) => (b.like || 0) - (a.like || 0));
        }
        return posts;
    }, [posts, activeTab, friendUserIds, userProfile?.id]);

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
        <main className="min-h-screen w-full bg-page pb-16 md:pb-0">
            {/* Mobile top bar (tablet and desktop use the left nav) */}
            <Navbar onOpenFriends={() => setIsFriendsOpen(true)} className="md:hidden" />

            <div className="mx-auto flex min-h-screen w-full max-w-[1230px] justify-center">
                {/* Left Navigation Rail: icon-only 768–1199, full 1200+ */}
                <aside className="sticky top-0 z-40 hidden h-screen w-[72px] shrink-0 border-r border-line md:block desk:w-[260px]">
                    <Sidebar
                        onOpenFriends={() => setIsFriendsOpen(true)}
                        onOpenPost={() => setIsPostModelOpen?.(true)}
                    />
                </aside>

                {/* Center Feed */}
                <section className="flex min-h-screen w-full max-w-[640px] flex-1 min-w-0 flex-col">
                    {/* Sticky Tabs: equal width */}
                    <div className="sticky top-0 z-30 grid grid-cols-4 border-b border-line bg-page/95 backdrop-blur-sm">
                        {tabs.map((tab) => {
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => handleTabChange(tab.id)}
                                    aria-current={isActive ? "page" : undefined}
                                    className={`relative min-h-13 px-2 py-3 text-center text-[15px] transition-colors ${
                                        isActive
                                            ? "font-semibold text-ink"
                                            : "font-medium text-muted hover:text-ink"
                                    }`}
                                >
                                    {tab.label}
                                    {isActive && (
                                        <span className="absolute inset-x-4 bottom-0 h-[3px] rounded-full bg-[var(--brand)]" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Stories above composer */}
                    <div className="px-4 sm:px-6">
                        <StoriesBar />
                    </div>

                    {/* Inline Composer */}
                    <div className="border-b border-line px-4 py-4 sm:px-6">
                        <div className="flex items-start gap-3">
                            <button
                                type="button"
                                onClick={() => navigate(profileRoute)}
                                className="mt-0.5 shrink-0 rounded-full"
                                aria-label="Go to profile"
                            >
                                <Avatar
                                    src={userProfile?.profile}
                                    name={getDisplayName(userProfile)}
                                    size="post"
                                />
                            </button>

                            <form onSubmit={handleComposerSubmit} className="min-w-0 flex-1 space-y-2.5">
                                <textarea
                                    value={composerText}
                                    onChange={(e) => setComposerText(e.target.value)}
                                    onFocus={() => setComposerFocused(true)}
                                    onBlur={() => setComposerFocused(false)}
                                    rows={composerFocused || composerText ? 3 : 1}
                                    maxLength={2000}
                                    placeholder={`What's happening${
                                        userProfile?.username ? `, ${getDisplayName(userProfile).split(" ")[0]}` : ""
                                    }?`}
                                    aria-label="Create a post"
                                    className="w-full resize-none border-0 bg-transparent px-0 py-2 text-[18px] leading-[1.6] text-ink placeholder:text-muted focus:outline-none"
                                />

                                <div className="flex items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsPostModelOpen?.(true)}
                                        className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-brand transition-colors hover:bg-brand-soft"
                                        title="Add media"
                                        aria-label="Add media"
                                    >
                                        <ImagePlus size={20} strokeWidth={1.75} />
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!composerText.trim() || posting}
                                        className="inline-flex h-9 items-center justify-center rounded-full bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-45 dark:text-slate-950"
                                    >
                                        {posting ? "Posting..." : "Post"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>

                    {/* Feed Stream */}
                    <div className="flex flex-1 flex-col">
                        {isInitialLoading ? (
                            <PostSkeleton count={2} />
                        ) : initialError ? (
                            <div className="px-6 py-20 text-center" role="alert">
                                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-muted">
                                    <Inbox size={18} />
                                </div>
                                <h3 className="text-sm font-semibold text-ink">Unable to load posts</h3>
                                <p className="mt-1 text-xs text-muted">{initialError}</p>
                                <button
                                    type="button"
                                    onClick={() => void reload()}
                                    className="btn mt-4 text-xs"
                                >
                                    Try again
                                </button>
                            </div>
                        ) : filteredPosts.length > 0 ? (
                            filteredPosts.map((post) => (
                                <PostCard
                                    key={post.id}
                                    variant="stream"
                                    {...post}
                                    currentUserProfile={userProfile}
                                    currentUserId={userProfile?.id}
                                    isFriend={
                                        !!post.author?.userId && friendUserIds.includes(post.author.userId)
                                    }
                                    isPending={
                                        !!post.author?.userId &&
                                        pendingSenderIds.includes(post.author.userId)
                                    }
                                    onDeleted={handlePostDeleted}
                                    onUpdated={handlePostUpdated}
                                />
                            ))
                        ) : (
                            <div className="px-6 py-20 text-center">
                                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-muted">
                                    <Inbox size={18} />
                                </div>
                                <h3 className="text-sm font-semibold text-ink">
                                    {searchQuery.trim()
                                        ? `No results for "${searchQuery.trim()}"`
                                        : activeTab === "friends"
                                        ? "No posts from friends yet"
                                        : activeTab === "media"
                                        ? "No media posts yet"
                                        : "No posts yet"}
                                </h3>
                                <p className="mt-1 text-xs text-muted">
                                    {activeTab !== "all"
                                        ? "Switch back to For you to see all posts."
                                        : "Be the first to start a conversation."}
                                </p>
                                {activeTab !== "all" ? (
                                    <button
                                        type="button"
                                        onClick={() => handleTabChange("all")}
                                        className="btn-secondary mt-4 text-xs"
                                    >
                                        View all posts
                                    </button>
                                ) : null}
                            </div>
                        )}
                        {posts.length > 0 && hasMore ? (
                            <div ref={loadMoreSentinelRef} className="py-5" aria-live="polite">
                                {isLoadingMore ? (
                                    <PostSkeleton />
                                ) : loadMoreError ? (
                                    <div className="px-4 text-center sm:px-5" role="alert">
                                        <p className="text-xs text-rose-500">{loadMoreError}</p>
                                        <button
                                            type="button"
                                            onClick={handleLoadMore}
                                            className="btn-secondary mt-2 text-xs"
                                        >
                                            Retry
                                        </button>
                                    </div>
                                ) : (
                                    <span className="sr-only">Scroll to load more posts</span>
                                )}
                            </div>
                        ) : posts.length > 0 && !isInitialLoading && !initialError ? (
                            <p className="py-5 text-center text-xs text-muted">You&apos;re all caught up.</p>
                        ) : null}
                    </div>
                </section>

                {/* Right Discovery Column: 1200+ only */}
                <aside className="sticky top-0 hidden h-screen w-[330px] shrink-0 overflow-y-auto border-l border-line px-5 py-4 custom-scrollbar desk:block">
                    <div className="relative">
                        <Search
                            size={17}
                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                        />
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="h-11 w-full rounded-full border border-transparent bg-subtle pl-10 pr-16 text-sm text-ink placeholder:text-muted focus:border-line focus:bg-surface focus:outline-none"
                            placeholder="Search posts..."
                            aria-label="Search posts"
                        />
                        {searchQuery ? (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted hover:bg-hover hover:text-ink"
                                aria-label="Clear search"
                            >
                                <X size={15} />
                            </button>
                        ) : (
                            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-surface px-2 py-0.5 text-xs font-medium text-muted">
                                {SEARCH_SHORTCUT}
                            </kbd>
                        )}
                    </div>

                    <div className="mt-5">
                        <Friends onSelectUser={(id) => setSelectedUserId(id)} />
                    </div>

                    <p className="px-2 py-5 text-xs text-muted">
                        khsocial &middot; &copy; {new Date().getFullYear()}
                    </p>
                </aside>
            </div>

            <BottomNav />

            {isPostModelOpen && <CreatePostModal onPostCreated={handlePostCreated} />}

            {isFriendsOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-end bg-slate-950/50 sm:items-center sm:justify-center sm:p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="friends-drawer-title"
                    onClick={() => setIsFriendsOpen(false)}
                >
                    <div
                        className="max-h-[88dvh] w-full overflow-y-auto rounded-t-xl border-t border-line bg-surface p-4 sm:max-h-[80vh] sm:max-w-lg sm:rounded-xl sm:border custom-scrollbar"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="mb-3 flex items-center justify-between px-1">
                            <h2
                                id="friends-drawer-title"
                                className="flex items-center gap-2 text-[15px] font-semibold text-ink"
                            >
                                <Users size={17} className="text-muted" />
                                People
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsFriendsOpen(false)}
                                className="rounded-md p-2 text-muted hover:bg-hover hover:text-ink"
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
