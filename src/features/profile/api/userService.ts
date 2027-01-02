import { apiGet, apiPut } from "../../../lib/axios";
import type { ApiResponse } from "../../../types/api";
import type { ProfileResponse, UpdateProfileRequest } from '../../auth';

class UserService {
  private endpoint = "/users";

  public getProfile(): Promise<ApiResponse<ProfileResponse>> {
    return apiGet<ApiResponse<ProfileResponse>>(`${this.endpoint}/profile`);
  }

  public getByNickname(nickname: string): Promise<ApiResponse<ProfileResponse>> {
    const cleanNickname = nickname.startsWith("@") ? nickname.slice(1) : nickname;
    return apiGet<ApiResponse<ProfileResponse>>(
      `${this.endpoint}/by-nickname/${encodeURIComponent(cleanNickname)}`,
    );
  }

  public updateProfile(data: UpdateProfileRequest): Promise<ApiResponse<ProfileResponse>> {
    return apiPut<ApiResponse<ProfileResponse>>(`${this.endpoint}/profile`, data);
  }

  public updateAvatar(file: File): Promise<ApiResponse<ProfileResponse>> {
    const form = new FormData();
    form.append("profile", file);
    return apiPut<ApiResponse<ProfileResponse>>(`${this.endpoint}/profile/avatar`, form);
  }
}

export const userService = new UserService();
