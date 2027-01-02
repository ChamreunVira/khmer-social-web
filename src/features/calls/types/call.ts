export type CallRoomType = 'DIRECT' | 'GROUP';
export type CallMediaType = 'AUDIO' | 'VIDEO';
export type CallRoomStatus = 'ACTIVE' | 'ENDED' | 'CANCELLED';
export type CallParticipantRole = 'HOST' | 'PARTICIPANT';
export type CallParticipantStatus =
  | 'INVITED'
  | 'ACCEPTED'
  | 'JOINED'
  | 'LEFT'
  | 'REJECTED'
  | 'MISSED'
  | 'REMOVED';
export type CallInvitationStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED';
export type CallHistoryOutcome =
  | 'COMPLETED'
  | 'MISSED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'LEFT'
  | 'REMOVED';

export interface CallAuthor {
  userId: number;
  username: string;
  nickname?: string | null;
  profile?: string | null;
  verified?: boolean;
}

export interface CallParticipant {
  userId: number;
  username: string;
  nickname?: string | null;
  profile?: string | null;
  verified?: boolean;
  role: CallParticipantRole;
  status: CallParticipantStatus;
  invitedAt?: string | null;
  joinedAt?: string | null;
  leftAt?: string | null;
}

export interface CallInvitation {
  id: number;
  callId: number;
  inviter: CallAuthor;
  invitee: CallAuthor;
  status: CallInvitationStatus;
  expiresAt: string;
  createdAt: string;
  respondedAt?: string | null;
}

export interface CallResponse {
  id: number;
  roomName: string;
  type: CallRoomType;
  callType: CallMediaType;
  title?: string | null;
  status: CallRoomStatus;
  host: CallAuthor;
  participants: CallParticipant[];
  maxParticipants: number;
  myRole?: CallParticipantRole | null;
  myStatus?: CallParticipantStatus | null;
  canJoin: boolean;
  canEnd: boolean;
  canCancel: boolean;
  canInvite: boolean;
  createdAt: string;
  endedAt?: string | null;
  endReason?: string | null;
}

export interface CallIncoming {
  invitation: CallInvitation;
  call: CallResponse;
}

export interface CallTokenResponse {
  token: string;
  url: string;
  roomName: string;
  identity: string;
  name: string;
  expiresAt: string;
  call: CallResponse;
}

export interface CallHistoryItem {
  id: number;
  callId: number;
  roomName: string;
  type: CallRoomType;
  callType: CallMediaType;
  title?: string | null;
  host: CallAuthor;
  participants: CallAuthor[];
  outcome: CallHistoryOutcome;
  joined: boolean;
  joinedAt?: string | null;
  leftAt?: string | null;
  durationSeconds: number;
  endedAt?: string | null;
  createdAt: string;
}

export interface CallHistoryPage {
  content: CallHistoryItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  last: boolean;
}

export interface CallRealtimeEvent {
  eventType: 'CALL_INVITATION' | 'CALL_UPDATED' | 'CALL_ENDED' | string;
  call?: CallResponse | null;
  invitation?: CallInvitation | null;
  actor?: CallAuthor | null;
  reason?: string | null;
}

export interface StartDirectCallPayload {
  inviteeId: number;
  callType: CallMediaType;
}

export interface CreateGroupCallPayload {
  title: string;
  participantIds: number[];
  callType: CallMediaType;
}
