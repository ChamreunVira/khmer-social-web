import { createContext, useContext } from 'react';
import type {
  CallIncoming,
  CallMediaType,
  CallRealtimeEvent,
  CreateGroupCallPayload,
} from '../types/call';

export interface CallContextValue {
  incomingCalls: CallIncoming[];
  connected: boolean;
  refreshIncoming: () => Promise<void>;
  acceptIncoming: (callId: number) => Promise<void>;
  rejectIncoming: (callId: number) => Promise<void>;
  removeIncoming: (callId: number) => void;
  startDirectCall: (inviteeId: number, callType: CallMediaType) => Promise<void>;
  startGroupCall: (payload: CreateGroupCallPayload) => Promise<void>;
  subscribeToCallEvents: (
    listener: (event: CallRealtimeEvent) => void,
  ) => () => void;
}

export const CallContext = createContext<CallContextValue | null>(null);

export const useCallContext = (): CallContextValue => {
  const context = useContext(CallContext);
  if (!context) {
    throw new Error('useCallContext must be used inside CallProvider');
  }
  return context;
};
