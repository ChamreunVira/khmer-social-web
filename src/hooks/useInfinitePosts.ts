import { useCallback, useEffect, useRef, useState } from "react";
import { postService } from "../service/PostService";
import { cachePosts } from "../lib/postCache";
import { getApiErrorMessage, isRequestCanceled } from "../lib/apiError";
import type { PostResponse } from "../types/post";

const DEFAULT_PAGE_SIZE = 10;

const mergeUniquePosts = (currentPosts: PostResponse[], incomingPosts: PostResponse[]): PostResponse[] => {
    if (incomingPosts.length === 0) return currentPosts;
    const seenIds = new Set(currentPosts.map((post) => post.id));
    const uniqueIncoming: PostResponse[] = [];

    for (const post of incomingPosts) {
        if (!seenIds.has(post.id)) {
            seenIds.add(post.id);
            uniqueIncoming.push(post);
        }
    }

    return uniqueIncoming.length > 0 ? [...currentPosts, ...uniqueIncoming] : currentPosts;
};

export function useInfinitePosts(query = "", pageSize = DEFAULT_PAGE_SIZE) {
    const [posts, setPosts] = useState<PostResponse[]>([]);
    const [isInitialLoading, setIsInitialLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [initialError, setInitialError] = useState<string | null>(null);
    const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);

    const queryRef = useRef(query);
    queryRef.current = query;

    const requestIdRef = useRef(0);
    const inFlightRef = useRef(false);
    const nextCursorRef = useRef<number | null>(null);
    const hasMoreRef = useRef(true);
    const abortControllerRef = useRef<AbortController | null>(null);

    const fetchFirstPage = useCallback(async () => {
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        const requestId = ++requestIdRef.current;
        inFlightRef.current = true;
        nextCursorRef.current = null;
        hasMoreRef.current = true;

        setPosts([]);
        setHasMore(true);
        setInitialError(null);
        setLoadMoreError(null);
        setIsLoadingMore(false);
        setIsInitialLoading(true);

        try {
            const response = await postService.getFeed({
                limit: pageSize,
                query: queryRef.current,
                signal: controller.signal,
            });
            if (requestId !== requestIdRef.current) return;
            if (!response.success) throw new Error(response.message || "Unable to load posts");

            const page = response.data;
            const content = page?.content ?? [];
            cachePosts(content);
            setPosts(content);

            const canLoadMore = Boolean(page?.hasMore) && content.length > 0 && page?.nextCursor != null;
            nextCursorRef.current = page?.nextCursor ?? null;
            hasMoreRef.current = canLoadMore;
            setHasMore(canLoadMore);
        } catch (error) {
            if (requestId !== requestIdRef.current || isRequestCanceled(error)) return;
            setInitialError(getApiErrorMessage(error, "Unable to load posts. Please try again."));
            hasMoreRef.current = false;
            setHasMore(false);
        } finally {
            if (requestId === requestIdRef.current) {
                inFlightRef.current = false;
                abortControllerRef.current = null;
                setIsInitialLoading(false);
            }
        }
    }, [pageSize]);

    useEffect(() => {
        void fetchFirstPage();
    }, [fetchFirstPage, query]);

    useEffect(() => {
        return () => {
            requestIdRef.current += 1;
            abortControllerRef.current?.abort();
        };
    }, []);

    const loadMore = useCallback(async () => {
        if (inFlightRef.current || !hasMoreRef.current) return;
        const cursor = nextCursorRef.current;
        if (cursor == null) {
            hasMoreRef.current = false;
            setHasMore(false);
            return;
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;
        const requestId = requestIdRef.current;
        inFlightRef.current = true;
        setIsLoadingMore(true);
        setLoadMoreError(null);

        try {
            const response = await postService.getFeed({
                cursor,
                limit: pageSize,
                query: queryRef.current,
                signal: controller.signal,
            });
            if (requestId !== requestIdRef.current) return;
            if (!response.success) throw new Error(response.message || "Unable to load more posts");

            const page = response.data;
            const content = page?.content ?? [];
            cachePosts(content);
            setPosts((currentPosts) => mergeUniquePosts(currentPosts, content));

            const canLoadMore = Boolean(page?.hasMore) && content.length > 0 && page?.nextCursor != null;
            nextCursorRef.current = page?.nextCursor ?? null;
            hasMoreRef.current = canLoadMore;
            setHasMore(canLoadMore);
        } catch (error) {
            if (requestId !== requestIdRef.current || isRequestCanceled(error)) return;
            setLoadMoreError(getApiErrorMessage(error, "Unable to load more posts. Please try again."));
        } finally {
            if (requestId === requestIdRef.current) {
                inFlightRef.current = false;
                abortControllerRef.current = null;
                setIsLoadingMore(false);
            }
        }
    }, [pageSize]);

    const updatePost = useCallback((postId: number, changes: Partial<PostResponse>) => {
        setPosts((currentPosts) =>
            currentPosts.map((post) => (post.id === postId ? { ...post, ...changes } : post)),
        );
    }, []);

    const removePost = useCallback((postId: number) => {
        setPosts((currentPosts) => currentPosts.filter((post) => post.id !== postId));
    }, []);

    return {
        posts,
        isInitialLoading,
        isLoadingMore,
        initialError,
        loadMoreError,
        hasMore,
        loadMore,
        reload: fetchFirstPage,
        updatePost,
        removePost,
    };
}
