import { apiGet, apiPost } from "../../../lib/axios";
import type { ApiResponse, CursorPageResponse } from "../../../types/api";
import type { PostRequest, PostResponse, PostUpdate } from "../types/post";
import { BaseService } from "../../../lib/baseService";

export interface FeedParams {
    cursor?: number | null;
    limit?: number;
    query?: string;
    signal?: AbortSignal;
}

class PostService extends BaseService<PostResponse, PostRequest, PostUpdate> {
    public constructor(endpoint: string) {
        super(endpoint);
    }

    public toggleLike(id: number): Promise<void> {
        return apiPost<void>(`${this.endpoint}/${id}/like`);
    }

    public share(id: number): Promise<void> {
        return apiPost<void>(`${this.endpoint}/${id}/share`);
    }

    public getFeed(
        params: FeedParams = {},
    ): Promise<ApiResponse<CursorPageResponse<PostResponse>>> {
        const searchParams = new URLSearchParams();
        if (params.cursor != null) searchParams.set("cursor", String(params.cursor));
        if (params.limit != null) searchParams.set("limit", String(params.limit));
        const query = params.query?.trim();
        if (query) searchParams.set("q", query);
        const queryString = searchParams.toString();
        return apiGet<ApiResponse<CursorPageResponse<PostResponse>>>(
            `${this.endpoint}/feed${queryString ? `?${queryString}` : ""}`,
            { signal: params.signal },
        );
    }

    public getPostsByUserId(userId: number): Promise<ApiResponse<PostResponse[]>> {
        return apiGet<ApiResponse<PostResponse[]>>(`${this.endpoint}/user/${userId}`);
    }
}

export const postService = new PostService("/posts");
