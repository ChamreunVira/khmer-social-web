import { api } from "../lib/axios";
import type { ApiResponse, CursorPageResponse } from "../types/api";
import type { PostRequest, PostResponse, PostUpdate } from "../types/post";
import { BaseService } from "./baseService";

export interface FeedParams {
    cursor?: number | null;
    limit?: number;
    query?: string;
    signal?: AbortSignal;
}

class PostService extends BaseService<PostResponse , PostRequest , PostUpdate> {
    private endPoint: string;
    public constructor(endPoint: string) {
        super(endPoint)
        this.endPoint = endPoint;
    }
    public toggleLike(id: number) {
        return api.post(`${this.endPoint}/${id}/like`);
    }

    public getFeed(params: FeedParams = {}): Promise<ApiResponse<CursorPageResponse<PostResponse>>> {
        const searchParams = new URLSearchParams();
        if (params.cursor != null) searchParams.set("cursor", String(params.cursor));
        if (params.limit != null) searchParams.set("limit", String(params.limit));
        const query = params.query?.trim();
        if (query) searchParams.set("q", query);
        const queryString = searchParams.toString();
        return api.get(`${this.endPoint}/feed${queryString ? `?${queryString}` : ""}`, {
            signal: params.signal,
        });
    }

    public getPostsByUserId(userId: number): Promise<ApiResponse<PostResponse[]>> {
        return api.get(`${this.endPoint}/user/${userId}`);
    }
}

export const postService = new PostService("/posts");
