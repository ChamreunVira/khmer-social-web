import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AppContextProvider } from '../../../app/appContext';
import { CallContext, type CallContextValue } from './callContext';
import IncomingCallModal from '../components/IncomingCallModal';
import { callService } from '../api/callService';
import type {
  CallIncoming,
  CallMediaType,
  CallRealtimeEvent,
  CreateGroupCallPayload,
} from '../types/call';
import { getToken } from '../../../lib/tokenManager';
import { getWebSocketUrl } from '../../../lib/wsUrl';
import { playNotificationSound } from '../../../lib/sound';
import { getApiErrorMessage } from '../../../lib/apiError';

export const CallProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const appContext = useContext(AppContextProvider);
  const isLoggedIn = appContext?.isLoggedIn ?? false;
  const currentUserId = appContext?.userProfile?.id ?? null;
  const navigate = useNavigate();

  const [incomingCalls, setIncomingCalls] = useState<CallIncoming[]>([]);
  const [connected, setConnected] = useState(false);

  const clientRef = useRef<Client | null>(null);
  const incomingRef = useRef<CallIncoming[]>(incomingCalls);
  incomingRef.current = incomingCalls;
  const eventListenersRef = useRef<Set<(event: CallRealtimeEvent) => void>>(new Set());
  const connectedOnceRef = useRef(false);

  const removeIncoming = useCallback((callId: number) => {
    setIncomingCalls((prev) => prev.filter((item) => item.call.id !== callId));
  }, []);

  const refreshIncoming = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const response = await callService.getPendingInvitations();
      if (response.success && Array.isArray(response.data)) {
        setIncomingCalls(response.data);
      }
    } catch (error) {
      console.error('Failed to load pending call invitations:', error);
    }
  }, [isLoggedIn]);

  const handleCallEvent = useCallback((event: CallRealtimeEvent) => {
    eventListenersRef.current.forEach((listener) => listener(event));

    const call = event.call;
    if (!call || typeof call.id !== 'number') return;

    if (event.eventType === 'CALL_INVITATION') {
      const invitation = event.invitation;
      if (!invitation || invitation.status !== 'PENDING' || call.status !== 'ACTIVE') {
        return;
      }
      const incoming: CallIncoming = { invitation, call };
      const exists = incomingRef.current.some((item) => item.call.id === call.id);
      setIncomingCalls((prev) => {
        if (prev.some((item) => item.call.id === call.id)) {
          return prev.map((item) => (item.call.id === call.id ? incoming : item));
        }
        return [...prev, incoming];
      });
      if (!exists) {
        playNotificationSound();
      }
      return;
    }

    if (event.eventType === 'CALL_UPDATED') {
      setIncomingCalls((prev) => {
        if (call.status !== 'ACTIVE' || call.myStatus !== 'INVITED') {
          return prev.filter((item) => item.call.id !== call.id);
        }
        return prev.map((item) =>
          item.call.id === call.id ? { ...item, call } : item,
        );
      });
      return;
    }

    if (event.eventType === 'CALL_ENDED') {
      removeIncoming(call.id);
    }
  }, [removeIncoming]);

  const acceptIncoming = useCallback(
    async (callId: number) => {
      try {
        const response = await callService.accept(callId);
        if (!response.success) {
          throw new Error(response.message || 'Failed to accept the call.');
        }
        removeIncoming(callId);
        navigate(`/calls/${callId}`);
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to accept the call.'));
        removeIncoming(callId);
        void refreshIncoming();
      }
    },
    [navigate, refreshIncoming, removeIncoming],
  );

  const rejectIncoming = useCallback(
    async (callId: number) => {
      try {
        await callService.reject(callId);
        removeIncoming(callId);
        toast.info('Call declined.');
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to decline the call.'));
        removeIncoming(callId);
      }
    },
    [removeIncoming],
  );

  const startDirectCall = useCallback(
    async (inviteeId: number, callType: CallMediaType) => {
      try {
        const response = await callService.startDirectCall({ inviteeId, callType });
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Failed to start the call.');
        }
        navigate(`/calls/${response.data.id}`);
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to start the call.'));
        throw error;
      }
    },
    [navigate],
  );

  const startGroupCall = useCallback(
    async (payload: CreateGroupCallPayload) => {
      try {
        const response = await callService.createGroupCall(payload);
        if (!response.success || !response.data) {
          throw new Error(response.message || 'Failed to create the group call.');
        }
        navigate(`/calls/${response.data.id}`);
      } catch (error) {
        toast.error(getApiErrorMessage(error, 'Failed to create the group call.'));
        throw error;
      }
    },
    [navigate],
  );

  const subscribeToCallEvents = useCallback(
    (listener: (event: CallRealtimeEvent) => void) => {
      eventListenersRef.current.add(listener);
      return () => {
        eventListenersRef.current.delete(listener);
      };
    },
    [],
  );

  useEffect(() => {
    if (!isLoggedIn || !currentUserId) {
      setIncomingCalls([]);
      setConnected(false);
      connectedOnceRef.current = false;
      if (clientRef.current) {
        void clientRef.current.deactivate();
        clientRef.current = null;
      }
      return;
    }

    void refreshIncoming();

    const token = getToken();
    if (!token) return;

    const client = new Client({
      brokerURL: getWebSocketUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      heartbeatIncoming: 15000,
      heartbeatOutgoing: 15000,
      onConnect: () => {
        setConnected(true);
        if (connectedOnceRef.current) {
          void refreshIncoming();
        } else {
          connectedOnceRef.current = true;
        }
        client.subscribe('/user/queue/call-events', (frame) => {
          try {
            const event = JSON.parse(frame.body) as CallRealtimeEvent | null;
            if (!event || typeof event.eventType !== 'string') return;
            handleCallEvent(event);
          } catch (error) {
            console.error('Failed to parse incoming call event:', error);
          }
        });
      },
      onDisconnect: () => setConnected(false),
      onWebSocketClose: () => setConnected(false),
      onStompError: (frame) => {
        console.warn('Call STOMP error:', frame.headers.message);
        setConnected(false);
      },
    });

    clientRef.current = client;
    client.activate();

    return () => {
      setConnected(false);
      void client.deactivate();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
  }, [currentUserId, handleCallEvent, isLoggedIn, refreshIncoming]);

  useEffect(() => {
    if (incomingCalls.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setIncomingCalls((prev) =>
        prev.filter((item) => {
          const expiresAt = new Date(item.invitation.expiresAt).getTime();
          return Number.isNaN(expiresAt) || expiresAt > now;
        }),
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [incomingCalls.length]);

  const value = useMemo<CallContextValue>(
    () => ({
      incomingCalls,
      connected,
      refreshIncoming,
      acceptIncoming,
      rejectIncoming,
      removeIncoming,
      startDirectCall,
      startGroupCall,
      subscribeToCallEvents,
    }),
    [
      acceptIncoming,
      connected,
      incomingCalls,
      refreshIncoming,
      rejectIncoming,
      removeIncoming,
      startDirectCall,
      startGroupCall,
      subscribeToCallEvents,
    ],
  );

  return (
    <CallContext.Provider value={value}>
      {children}
      <IncomingCallModal />
    </CallContext.Provider>
  );
};
