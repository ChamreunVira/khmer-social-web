import type { AxiosRequestConfig } from "axios";
import { apiGet, apiPost } from "../../../lib/axios";
import type { ApiResponse } from "../../../types/api";
import type { AuthRequest, UserRequest, UserResponse } from "../types/auth";

class AuthService {
    private endpoint: string;

    public constructor(endpoint: string) {
        this.endpoint = endpoint;
    }

    public register(
        data: FormData | UserRequest,
        config?: AxiosRequestConfig,
    ): Promise<ApiResponse<UserResponse>> {
        return apiPost<ApiResponse<UserResponse>>(`${this.endpoint}/register`, data, config);
    }

    public login(data: AuthRequest): Promise<ApiResponse<UserResponse>> {
        return apiPost<ApiResponse<UserResponse>>(`${this.endpoint}/login`, data);
    }

    public logout(): Promise<ApiResponse<unknown>> {
        return apiPost<ApiResponse<unknown>>(`${this.endpoint}/logout`);
    }

    public getProfile(): Promise<ApiResponse<UserResponse>> {
        return apiGet<ApiResponse<UserResponse>>(`${this.endpoint}/profile`);
    }

    public getUserById(userId: number): Promise<ApiResponse<UserResponse>> {
        return apiGet<ApiResponse<UserResponse>>(`${this.endpoint}/user/${userId}`);
    }

    public isAuthenticated(): Promise<boolean> {
        return apiGet<boolean>(`${this.endpoint}/is-authenticated`);
    }
}

export const authService = new AuthService("/auth");
