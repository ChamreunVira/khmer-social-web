import { api } from "../lib/axios";
import type { ApiResponse } from "../types/api";
import type { ProfileResponse, UpdateProfileRequest } from "../types/auth";

class UserService {
  private endpoint: string = "/users";

  public async getProfile(): Promise<ApiResponse<ProfileResponse>> {
    return api.get(`${this.endpoint}/profile`);
  }

  public async getByNickname(
    nickname: string,
  ): Promise<ApiResponse<ProfileResponse>> {
    const cleanNickname = nickname.startsWith("@")
      ? nickname.slice(1)
      : nickname;
    return api.get(`${this.endpoint}/by-nickname/${encodeURIComponent(cleanNickname)}`);
  }

  public async updateProfile(
    data: UpdateProfileRequest,
  ): Promise<ApiResponse<ProfileResponse>> {
    return api.put(`${this.endpoint}/profile`, data);
  }

  public async updateAvatar(file: File): Promise<ApiResponse<ProfileResponse>> {
    const form = new FormData();
    form.append("profile", file);
    return api.put(`${this.endpoint}/profile/avatar`, form);
  }

  public async setVerified(
    verified: boolean,
  ): Promise<ApiResponse<ProfileResponse>> {
    return api.post(`${this.endpoint}/verify?verified=${verified}`);
  }
}

export const userService = new UserService();
