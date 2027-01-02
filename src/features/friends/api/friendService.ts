import { apiDelete, apiGet, apiPost } from "../../../lib/axios";
import type { FriendResponse, FriendSenderResponse } from "../types/friend";

export const friendService = {
  sendRequest: (receiverId: number): Promise<string> =>
    apiPost<string>(`/friends/request/${receiverId}`),

  accept: (requestId: number): Promise<string> =>
    apiPost<string>(`/friends/accept/${requestId}`),

  reject: (requestId: number): Promise<string> =>
    apiPost<string>(`/friends/reject/${requestId}`),

  getFriends: async (userId: number): Promise<FriendResponse[]> =>
    (await apiGet<FriendResponse[]>(`/friends/${userId}`)) ?? [],

  getPending: async (userId: number): Promise<FriendSenderResponse[]> =>
    (await apiGet<FriendSenderResponse[]>(`/friends/pending/${userId}`)) ?? [],

  getSuggestions: async (): Promise<FriendResponse[]> =>
    (await apiGet<FriendResponse[]>("/friends/suggestions")) ?? [],

  deleteFriend: (friendId: number): Promise<string> =>
    apiDelete<string>(`/friends/${friendId}`),
};
