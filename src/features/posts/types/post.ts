import type { CommentResponse } from "./comment";

export type PostVisibility = "PUBLIC" | "FRIENDS" | "PRIVATE";

export interface PostResponse {
    id: number,
    title: string,
    content: string,
    visibility?: PostVisibility,
    image?: string,
    images?: string[],
    author: {
        userId: number,
        username: string,
        nickname?: string,
        profile: string,
        verified?: boolean
    },
    comments?: CommentResponse[],
    like: number,
    likeByMe: boolean,
    createdAt: string,
    updatedAt: string
};

export type Posts = Partial<PostResponse>;

export interface PostRequest {
    title: string;
    content: string;
    visibility?: PostVisibility;
}

export type PostUpdate = Partial<PostRequest>;
