export interface StoryResponse {
    id: number;
    type: "image" | "text";
    mediaUrl?: string;
    caption?: string;
    bgColor?: string;
    audioUrl?: string;
    youtubeVideoId?: string;
    createdAt: string;
    expiresAt: string;
    author: {
        userId: number;
        username: string;
        nickname?: string;
        profile?: string;
        verified?: boolean;
    };
}

export interface StoryItem {
    id: string;
    numericId: number;
    authorId: number;
    authorName: string;
    authorNickname?: string;
    authorAvatar?: string;
    authorVerified?: boolean;
    type: "image" | "text";
    mediaUrl?: string;
    caption?: string;
    bgColor?: string;
    audioUrl?: string;
    youtubeVideoId?: string;
    createdAt: number;
    isOwn: boolean;
}

export interface StoryGroup {
    authorId: number;
    authorName: string;
    authorNickname?: string;
    authorAvatar?: string;
    authorVerified?: boolean;
    isOwn: boolean;
    items: StoryItem[];
    latestAt: number;
}
