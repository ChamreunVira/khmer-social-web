import type { AxiosRequestConfig } from "axios";
import { apiDelete, apiGet, apiPost, apiPut } from "../lib/axios";
import type { ApiResponse } from "../types/api";

export abstract class BaseService<T, C, U> {
    protected endpoint: string;

    protected constructor(endpoint: string) {
        this.endpoint = endpoint;
    }

    getAll(): Promise<ApiResponse<T[]>> {
        return apiGet<ApiResponse<T[]>>(this.endpoint);
    }

    getById(id: number | string): Promise<ApiResponse<T>> {
        return apiGet<ApiResponse<T>>(`${this.endpoint}/${id}`);
    }

    create(data: C | FormData, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
        return apiPost<ApiResponse<T>>(this.endpoint, data, config);
    }

    update(
        id: number | string,
        data: U | FormData,
        config?: AxiosRequestConfig,
    ): Promise<ApiResponse<T>> {
        return apiPut<ApiResponse<T>>(`${this.endpoint}/${id}`, data, config);
    }

    delete(id: number | string): Promise<void> {
        return apiDelete<void>(`${this.endpoint}/${id}`);
    }
}
