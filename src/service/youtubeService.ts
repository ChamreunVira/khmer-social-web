const YOUTUBE_API_KEY = (import.meta.env.VITE_YOUTUBE_API_KEY as string | undefined)?.trim();

export interface YouTubeVideo {
    id: string;
    title: string;
    channelTitle: string;
    thumbnail: string;
}

export const isYouTubeSearchConfigured = (): boolean => Boolean(YOUTUBE_API_KEY);

interface YouTubeSearchItem {
    id?: { videoId?: string };
    snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: {
            medium?: { url?: string };
            default?: { url?: string };
        };
    };
}

interface YouTubeSearchResponse {
    items?: YouTubeSearchItem[];
    error?: { message?: string };
}

export const searchYouTubeMusic = async (
    query: string,
    signal?: AbortSignal,
): Promise<YouTubeVideo[]> => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return [];
    if (!YOUTUBE_API_KEY) {
        throw new Error(
            "YouTube search is not configured. Add VITE_YOUTUBE_API_KEY to your environment.",
        );
    }

    const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoCategoryId: "10", // Music
        videoEmbeddable: "true",
        maxResults: "10",
        q: trimmedQuery,
        safeSearch: "moderate",
        key: YOUTUBE_API_KEY,
    });

    const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
        { signal },
    );
    const payload = (await response.json()) as YouTubeSearchResponse;

    if (!response.ok) {
        throw new Error(payload.error?.message || "Unable to search YouTube right now.");
    }

    return (payload.items ?? [])
        .map((item): YouTubeVideo | null => {
            const id = item.id?.videoId;
            const snippet = item.snippet;
            if (!id || !snippet?.title) return null;
            return {
                id,
                title: snippet.title,
                channelTitle: snippet.channelTitle || "YouTube",
                thumbnail:
                    snippet.thumbnails?.medium?.url ||
                    snippet.thumbnails?.default?.url ||
                    `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
            };
        })
        .filter((video): video is YouTubeVideo => Boolean(video));
};
