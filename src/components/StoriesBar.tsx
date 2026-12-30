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
            <section className="border-b border-line py-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-ink">
                        Stories
                    </h3>
                    {currentUser && (
                        <button
                            type="button"
                            onClick={() => setCreatorOpen(true)}
                            className="text-meta inline-flex items-center gap-1 font-medium text-brand hover:underline"
                        >
                            <PlusCircle size={14} />
                            Add story
                        </button>
                    )}
                </div>

                {loading && storyGroups.length === 0 ? (
                    <div className="flex items-center gap-4 animate-pulse">
                        {[1, 2, 3].map((n) => (
                            <div
                                key={n}
                                className="h-14 w-14 rounded-full bg-subtle"
                            />
                        ))}
                    </div>
                ) : storyGroups.length === 0 ? (
                    <p className="text-meta text-muted">
                        No active stories yet. Share the first one.
                    </p>
                ) : (
                    <div className="flex items-start gap-4 overflow-x-auto pb-1 custom-scrollbar">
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
                                    className="group flex w-16 shrink-0 flex-col items-center gap-1.5"
                                >
                                    <div className="relative">
                                        <div
                                            className={`h-14 w-14 rounded-full p-[2px] ${
                                                hasUnviewed
                                                    ? "bg-[var(--brand)]"
                                                    : "bg-[var(--border-subtle)]"
                                            }`}
                                        >
                                            <div className="h-full w-full overflow-hidden rounded-full bg-surface p-[2px]">
                                                {group.authorAvatar ? (
                                                    <img
                                                        src={group.authorAvatar}
                                                        alt={group.authorName}
                                                        loading="lazy"
                                                        decoding="async"
                                                        className="w-full h-full rounded-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-full w-full items-center justify-center rounded-full bg-subtle text-xs font-semibold text-secondary">
                                                        {group.authorName[0]?.toUpperCase() || "U"}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        {hasAudio && (
                                            <span
                                                className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--brand)] text-white ring-2 ring-[var(--bg-page)]"
                                                aria-label="Includes background audio"
                                                title="Includes background audio"
                                            >
                                                <Music2 size={10} />
                                            </span>
                                        )}
                                    </div>
                                    <span className="w-full truncate text-center text-xs font-medium text-muted">
                                        {group.isOwn ? "You" : (group.authorNickname?.replace(/^@/, "") || (!group.authorName.includes("@") ? group.authorName.split(" ")[0] : "User"))}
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
