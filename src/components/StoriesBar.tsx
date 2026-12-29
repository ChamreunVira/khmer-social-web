import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { AppContextProvider } from "../context/AppContext";
import { storyService } from "../service/storyService";
import type { StoryGroup, StoryItem, StoryResponse } from "../types/story";
import StoryCreatorModal from "./StoryCreatorModal";
import StoryViewerModal from "./StoryViewerModal";

const StoriesBar: React.FC = () => {
    const context = useContext(AppContextProvider);
    const currentUser = context?.userProfile ?? null;

    const [stories, setStories] = useState<StoryResponse[]>([]);
    const [viewedIds, setViewedIds] = useState<Set<string>>(() => new Set());
    const [loading, setLoading] = useState(false);
    const [creatorOpen, setCreatorOpen] = useState(false);
    const [viewerGroupIndex, setViewerGroupIndex] = useState<number | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);

    const fetchStories = useCallback(async () => {
        try {
            setLoading(true);
            const response = await storyService.getAll();
            if (response.success && Array.isArray(response.data)) {
                setStories(response.data);
            }
        } catch (err) {
            console.error("Failed to fetch stories:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStories();
    }, [fetchStories]);

    const handleStoryCreated = (story: StoryResponse) => {
        setStories((prev) => [story, ...prev]);
    };

    const handleDeleteStory = async (storyId: string) => {
        const numericId = Number(storyId);
        if (!Number.isInteger(numericId)) return;
        try {
            await storyService.delete(numericId);
            setStories((prev) => prev.filter((s) => s.id !== numericId));
            toast.success("Story deleted");
        } catch (err: any) {
            toast.error(err?.response?.data?.message || "Failed to delete story");
        }
    };

    const markViewed = useCallback((storyId: string) => {
        setViewedIds((prev) => {
            if (prev.has(storyId)) return prev;
            const next = new Set(prev);
            next.add(storyId);
            return next;
        });
    }, []);

    const storyGroups = useMemo<StoryGroup[]>(() => {
        const groups = new Map<number, StoryGroup>();

        stories.forEach((story) => {
            if (!story.author?.userId) return;
            const createdMs = story.createdAt ? new Date(story.createdAt).getTime() || Date.now() : Date.now();
            const isOwn = !!currentUser?.id && story.author.userId === currentUser.id;
            const item: StoryItem = {
                id: String(story.id),
                numericId: story.id,
                authorId: story.author.userId,
                authorName: story.author.username,
                authorNickname: story.author.nickname,
                authorAvatar: story.author.profile,
                type: story.type === "text" ? "text" : "image",
                mediaUrl: story.mediaUrl,
                caption: story.caption,
                bgColor: story.bgColor,
                createdAt: createdMs,
                isOwn,
            };

            const existing = groups.get(item.authorId);
            if (existing) {
                existing.items.push(item);
                existing.latestAt = Math.max(existing.latestAt, item.createdAt);
            } else {
                groups.set(item.authorId, {
                    authorId: item.authorId,
                    authorName: item.authorName,
                    authorNickname: item.authorNickname,
                    authorAvatar: item.authorAvatar,
                    isOwn,
                    items: [item],
                    latestAt: item.createdAt,
                });
            }
        });

        return Array.from(groups.values()).sort((a, b) => {
            if (a.isOwn && !b.isOwn) return -1;
            if (!a.isOwn && b.isOwn) return 1;
            return b.latestAt - a.latestAt;
        });
    }, [stories, currentUser?.id]);

    const scrollRight = () => {
        scrollRef.current?.scrollBy({ left: 220, behavior: "smooth" });
    };

    return (
        <>
            <div className="relative">
                <div
                    ref={scrollRef}
                    className="flex items-stretch gap-2.5 overflow-x-auto pb-0.5 custom-scrollbar"
                >
                    {/* Add Story Card */}
                    {currentUser && (
                        <button
                            type="button"
                            onClick={() => setCreatorOpen(true)}
                            className="card shrink-0 w-24 h-28 flex flex-col items-center justify-center gap-2 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors group"
                        >
                            <span className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 group-hover:border-indigo-400 flex items-center justify-center text-slate-600 dark:text-slate-300 group-hover:text-indigo-600 transition-colors">
                                <Plus size={20} />
                            </span>
                            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                                Add Story
                            </span>
                        </button>
                    )}

                    {/* Loading Skeletons */}
                    {loading && storyGroups.length === 0 && (
                        <>
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="card shrink-0 w-24 h-28 flex flex-col items-center justify-center gap-2 animate-pulse"
                                >
                                    <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-800" />
                                    <div className="h-2.5 w-12 rounded-sm bg-slate-100 dark:bg-slate-800" />
                                </div>
                            ))}
                        </>
                    )}

                    {/* Individual Story Cards */}
                    {storyGroups.map((group, idx) => {
                        const hasUnviewed = group.items.some((item) => !viewedIds.has(item.id));
                        return (
                            <button
                                key={group.authorId}
                                type="button"
                                onClick={() => setViewerGroupIndex(idx)}
                                className="card shrink-0 w-24 h-28 px-2 flex flex-col items-center justify-center gap-2 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors group"
                            >
                                <div
                                    className={`w-12 h-12 rounded-full p-[2px] ${
                                        hasUnviewed
                                            ? "bg-indigo-600"
                                            : "bg-slate-200 dark:bg-slate-700"
                                    }`}
                                >
                                    <div className="w-full h-full rounded-full p-[2px] bg-white dark:bg-slate-900 overflow-hidden">
                                        {group.authorAvatar ? (
                                            <img
                                                src={group.authorAvatar}
                                                alt={group.authorName}
                                                className="w-full h-full rounded-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-semibold text-sm">
                                                {group.authorName[0]?.toUpperCase() || "U"}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <span className="text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate w-full text-center">
                                    {group.isOwn ? "You" : group.authorName.split(" ")[0]}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {storyGroups.length > 4 && (
                    <button
                        type="button"
                        onClick={scrollRight}
                        className="hidden sm:flex absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 items-center justify-center hover:border-slate-400 transition-colors"
                        aria-label="Scroll stories right"
                    >
                        <ChevronRight size={15} />
                    </button>
                )}
            </div>

            {creatorOpen && (
                <StoryCreatorModal
                    onClose={() => setCreatorOpen(false)}
                    onCreated={handleStoryCreated}
                />
            )}

            {viewerGroupIndex !== null && (
                <StoryViewerModal
                    groups={storyGroups}
                    initialGroupIndex={viewerGroupIndex}
                    onClose={() => setViewerGroupIndex(null)}
                    onViewStory={markViewed}
                    onDeleteStory={handleDeleteStory}
                />
            )}
        </>
    );
};

export default StoriesBar;
