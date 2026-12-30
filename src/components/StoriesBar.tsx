import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Music2, PlusCircle } from "lucide-react";
import { toast } from "react-toastify";
import { AppContextProvider } from "../context/appContext";
import { storyService } from "../service/storyService";
import type { StoryGroup, StoryItem, StoryResponse } from "../types/story";
import StoryCreatorModal from "./StoryCreatorModal";
import StoryViewerModal from "./StoryViewerModal";
import { getApiErrorMessage } from "../lib/apiError";

const StoriesBar: React.FC = () => {
    const context = useContext(AppContextProvider);
    const currentUser = context?.userProfile ?? null;

    const [stories, setStories] = useState<StoryResponse[]>([]);
    const [viewedIds, setViewedIds] = useState<Set<string>>(() => new Set());
    const [loading, setLoading] = useState(false);
    const [creatorOpen, setCreatorOpen] = useState(false);
    const [viewerGroupIndex, setViewerGroupIndex] = useState<number | null>(null);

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
        } catch (error: unknown) {
            toast.error(getApiErrorMessage(error, "Failed to delete story"));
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
            const createdMs = story.createdAt
                ? new Date(story.createdAt).getTime() || Date.now()
                : Date.now();
            const isOwn = !!currentUser?.id && story.author.userId === currentUser.id;
            const item: StoryItem = {
                id: String(story.id),
                numericId: story.id,
                authorId: story.author.userId,
                authorName: story.author.username,
                authorNickname: story.author.nickname,
                authorAvatar: story.author.profile,
                authorVerified: story.author.verified,
                type: story.type === "text" ? "text" : "image",
                mediaUrl: story.mediaUrl,
                caption: story.caption,
                bgColor: story.bgColor,
                audioUrl: story.audioUrl,
                youtubeVideoId: story.youtubeVideoId,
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
                    authorVerified: item.authorVerified,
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

    return (
        <>
            <section className="card p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Stories
                    </h3>
                    {currentUser && (
                        <button
                            type="button"
                            onClick={() => setCreatorOpen(true)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 transition-colors"
                        >
                            <PlusCircle size={14} />
                            Add story
                        </button>
                    )}
                </div>

                {loading && storyGroups.length === 0 ? (
                    <div className="flex items-center gap-2.5 animate-pulse">
                        {[1, 2, 3].map((n) => (
                            <div
                                key={n}
                                className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800"
                            />
                        ))}
                    </div>
                ) : storyGroups.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        No active stories yet. Share the first one.
                    </p>
                ) : (
                    <div className="flex items-start gap-3 overflow-x-auto pb-1 custom-scrollbar">
                        {storyGroups.map((group, idx) => {
                            const hasUnviewed = group.items.some((item) => !viewedIds.has(item.id));
                            const hasAudio = group.items.some(
                                (item) => Boolean(item.audioUrl || item.youtubeVideoId),
                            );
                            return (
                                <button
                                    key={group.authorId}
                                    type="button"
                                    onClick={() => setViewerGroupIndex(idx)}
                                    className="flex flex-col items-center gap-1 shrink-0 w-13 group"
                                >
                                    <div className="relative">
                                        <div
                                            className={`w-11 h-11 rounded-full p-[2px] ${
                                                hasUnviewed
                                                    ? "bg-indigo-600"
                                                    : "bg-slate-200 dark:bg-slate-700"
                                            }`}
                                        >
                                            <div className="w-full h-full rounded-full p-[1.5px] bg-white dark:bg-slate-900 overflow-hidden">
                                                {group.authorAvatar ? (
                                                    <img
                                                        src={group.authorAvatar}
                                                        alt={group.authorName}
                                                        loading="lazy"
                                                        decoding="async"
                                                        className="w-full h-full rounded-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-semibold text-xs">
                                                        {group.authorName[0]?.toUpperCase() || "U"}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        {hasAudio && (
                                            <span
                                                className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-indigo-600 text-white ring-2 ring-white dark:ring-slate-900 flex items-center justify-center"
                                                aria-label="Includes background audio"
                                                title="Includes background audio"
                                            >
                                                <Music2 size={9} />
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate w-full text-center">
                                        {group.isOwn ? "You" : group.authorName.split(" ")[0]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </section>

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
