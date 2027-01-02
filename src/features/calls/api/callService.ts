import { apiGet, apiPost } from '../../../lib/axios';
import type { ApiResponse } from '../../../types/api';
import type {
  CallHistoryPage,
  CallIncoming,
  CallResponse,
  CallTokenResponse,
  CreateGroupCallPayload,
  StartDirectCallPayload,
} from '../types/call';

export const callService = {
  startDirectCall: (
    payload: StartDirectCallPayload,
  ): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>('/calls/direct', payload),

  createGroupCall: (
    payload: CreateGroupCallPayload,
  ): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>('/calls/groups', payload),

  getCall: (callId: number): Promise<ApiResponse<CallResponse>> =>
    apiGet<ApiResponse<CallResponse>>(`/calls/${callId}`),

  getPendingInvitations: (): Promise<ApiResponse<CallIncoming[]>> =>
    apiGet<ApiResponse<CallIncoming[]>>('/calls/invitations/pending'),

  getHistory: (page = 0, size = 20): Promise<ApiResponse<CallHistoryPage>> =>
    apiGet<ApiResponse<CallHistoryPage>>('/calls/history', {
      params: { page, size },
    }),

  issueToken: (callId: number): Promise<ApiResponse<CallTokenResponse>> =>
    apiPost<ApiResponse<CallTokenResponse>>(`/calls/${callId}/token`),

  accept: (callId: number): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(`/calls/${callId}/accept`),

  reject: (callId: number): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(`/calls/${callId}/reject`),

  cancel: (callId: number): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(`/calls/${callId}/cancel`),

  leave: (callId: number): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(`/calls/${callId}/leave`),

  end: (callId: number): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(`/calls/${callId}/end`),

  invite: (
    callId: number,
    participantIds: number[],
  ): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(`/calls/${callId}/invite`, { participantIds }),

  removeParticipant: (
    callId: number,
    userId: number,
  ): Promise<ApiResponse<CallResponse>> =>
    apiPost<ApiResponse<CallResponse>>(
      `/calls/${callId}/participants/${userId}/remove`,
    ),
};
