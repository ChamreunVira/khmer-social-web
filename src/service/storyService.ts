import { api } from "../lib/axios";
import type { ApiResponse } from "../types/api";
import type { StoryResponse } from "../types/story";

class StoryService {
    private endpoint = "/stories";

    public getAll(): Promise<ApiResponse<StoryResponse[]>> {
        return api.get(this.endpoint);
    }

    public create(data: FormData): Promise<ApiResponse<StoryResponse>> {
        return api.post(this.endpoint, data);
    }

    public delete(id: number): Promise<void> {
        return api.delete(`${this.endpoint}/${id}`);
    }
}

export const storyService = new StoryService();
