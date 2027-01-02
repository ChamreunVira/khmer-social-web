import type { AxiosRequestConfig } from "axios";
import { apiDelete, apiGet, apiPost } from "../../../lib/axios";
import type { ApiResponse } from "../../../types/api";
import type { StoryResponse } from "../types/story";

class StoryService {
    private endpoint = "/stories";

    public getAll(): Promise<ApiResponse<StoryResponse[]>> {
        return apiGet<ApiResponse<StoryResponse[]>>(this.endpoint);
    }

    public create(data: FormData, config?: AxiosRequestConfig): Promise<ApiResponse<StoryResponse>> {
        return apiPost<ApiResponse<StoryResponse>>(this.endpoint, data, config);
    }

    public delete(id: number): Promise<void> {
        return apiDelete<void>(`${this.endpoint}/${id}`);
    }
}

export const storyService = new StoryService();
