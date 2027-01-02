import { apiDelete, apiGet, apiPost, apiPut } from "../../../lib/axios";
import type { ApiResponse } from "../../../types/api";
import type { CommentRequest, CommentResponse } from "../types/comment";
import { BaseService } from "../../../lib/baseService";

class CommentService extends BaseService<CommentResponse, CommentRequest, CommentRequest> {
    public constructor(endpoint: string) {
        super(endpoint);
    }

    public comment(postId: number, data: CommentRequest): Promise<ApiResponse<CommentResponse>> {
        return apiPost<ApiResponse<CommentResponse>>(`${this.endpoint}/${postId}/comments`, data);
    }

    public allComment(postId: number): Promise<ApiResponse<CommentResponse[]>> {
        return apiGet<ApiResponse<CommentResponse[]>>(`${this.endpoint}/${postId}/comments`);
    }

    public override update(
        id: number | string,
        data: CommentRequest,
    ): Promise<ApiResponse<CommentResponse>> {
        return apiPut<ApiResponse<CommentResponse>>(`${this.endpoint}/comments/${id}`, data);
    }

    public override delete(id: number | string): Promise<void> {
        return apiDelete<void>(`${this.endpoint}/comments/${id}`);
    }
}

export const commentService = new CommentService("/posts");
