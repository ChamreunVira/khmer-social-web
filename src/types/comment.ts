export interface CommentRequest {
    content: string;
    parentCommentId?: number | null;
}

export interface CommentResponse {
    id: number;
    content: string;
    createAt: string;
    image?: string;
    profile?: string;
    userId: number;
    username: string;
    nickname?: string;
    verified?: boolean;
    parentCommentId?: number | null;
}
