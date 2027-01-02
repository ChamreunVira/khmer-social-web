import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  ScreenShare,
  ScreenShareOff,
  UserMinus,
  Users,
  Video,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { ConnectionState, Room, RoomEvent, Track } from 'livekit-client';
import Avatar from '../../components/ui/Avatar';
import VerifiedBadge from '../../components/ui/VerifiedBadge';
import InviteCallParticipantsModal from './components/InviteCallParticipantsModal';
import { useAppContext } from '../../app/appContext';
import { useCallContext } from './context/callContext';
import { callService } from './api/callService';
import type {
  CallParticipant,
  CallParticipantRole,
  CallResponse,
  CallTokenResponse,
} from './types/call';
import { getApiErrorMessage } from '../../lib/apiError';
import { getDisplayName } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { getToken } from '../../lib/tokenManager';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://khmer-social-api.onrender.com/api/v1';

interface CallTileData {
  identity: string;
  name: string;
  isLocal: boolean;
  videoTrack: Track | null;
  screenTrack: Track | null;
  audioTrack: Track | null;
  micMuted: boolean;
  isSpeaking: boolean;
  role?: CallParticipantRole | null;
}

interface ParticipantTileProps {
  tile: CallTileData;
}

const ParticipantTile = ({ tile }: ParticipantTileProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const primaryVideoTrack = tile.screenTrack ?? tile.videoTrack;

  useEffect(() => {
    const element = videoRef.current;
    const track = primaryVideoTrack;
    if (!element || !track) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [primaryVideoTrack]);

  useEffect(() => {
    const element = audioRef.current;
    const track = tile.audioTrack;
    if (!element || !track || tile.isLocal) return;
    track.attach(element);
    void element.play().catch(() => undefined);
    return () => {
      track.detach(element);
    };
  }, [tile.audioTrack, tile.isLocal]);

  const showingScreen = Boolean(tile.screenTrack);
  const hasVideo = Boolean(primaryVideoTrack);

  return (
    <div
      className={`relative flex min-h-[180px] w-full items-center justify-center overflow-hidden rounded-2xl border bg-slate-900 transition-shadow ${
        tile.isSpeaking ? 'border-emerald-400 shadow-[0_0_0_2px_rgba(52,211,153,0.35)]' : 'border-white/10'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={tile.isLocal}
        className={`h-full w-full bg-slate-900 object-cover ${
          hasVideo ? 'block' : 'hidden'
        } ${tile.isLocal && !showingScreen ? 'scale-x-[-1]' : ''}`}
      />
      {!hasVideo && (
        <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
          <Avatar name={tile.name} size="lg" />
          <span className="max-w-full truncate text-sm font-semibold text-white">
            {tile.name}
          </span>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-slate-950/80 to-transparent px-3 pb-2.5 pt-8">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white">
          <span className="truncate">{tile.name}</span>
          {tile.isLocal && <span className="text-white/60">(You)</span>}
          {tile.role === 'HOST' && (
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/80">
              Host
            </span>
          )}
          {showingScreen && (
            <span className="rounded-full bg-indigo-500/80 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">
              Screen
            </span>
          )}
        </span>
        {tile.micMuted && (
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-600/90 text-white">
            <MicOff size={13} />
          </span>
        )}
      </div>
      {!tile.isLocal && <audio ref={audioRef} autoPlay className="hidden" />}
    </div>
  );
};

const CallPage = () => {
  const { callId } = useParams<{ callId: string }>();
  const numericCallId = Number(callId);
  const hasValidCallId = Number.isInteger(numericCallId) && numericCallId > 0;
  const navigate = useNavigate();
  const { userProfile } = useAppContext();
  const { subscribeToCallEvents, removeIncoming } = useCallContext();

  const [call, setCall] = useState<CallResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [connectingError, setConnectingError] = useState<string | null>(null);
  const [tokenInfo, setTokenInfo] = useState<CallTokenResponse | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    ConnectionState.Disconnected,
  );
  const [roomVersion, bumpRoom] = useState(0);
  const [micEnabled, setMicEnabled] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [activeSpeakerIds, setActiveSpeakerIds] = useState<string[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [rejoinNeeded, setRejoinNeeded] = useState(false);
  const [busyControl, setBusyControl] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState<'accept' | 'reject' | null>(null);

  const roomRef = useRef<Room | null>(null);
  const callRef = useRef<CallResponse | null>(null);
  const tokenInfoRef = useRef<CallTokenResponse | null>(null);
  const joiningRef = useRef(false);
  const leftRef = useRef(false);
  const explicitEndRef = useRef(false);
  const manualDisconnectRef = useRef(false);
  const connectAttemptRef = useRef(0);

  const refreshRoom = useCallback(() => {
    bumpRoom((value) => value + 1);
  }, []);

  useSeo({
    title: call?.title || 'Call',
    description: 'Secure video and audio call on khsocial.',
    path: `/calls/${numericCallId}`,
    noindex: true,
  });

  useEffect(() => {
    if (!hasValidCallId) {
      setPageError('Invalid call link.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setPageError(null);

    callService
      .getCall(numericCallId)
      .then((response) => {
        if (!active) return;
        if (response.success && response.data) {
          setCall(response.data);
          callRef.current = response.data;
        } else {
          setPageError(response.message || 'Call not found.');
        }
      })
      .catch((error) => {
        if (!active) return;
        setPageError(getApiErrorMessage(error, 'Failed to load the call.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasValidCallId, numericCallId]);

  useEffect(() => {
    if (!hasValidCallId) return;
    return subscribeToCallEvents((event) => {
      const eventCall = event.call;
      if (!eventCall || eventCall.id !== numericCallId) return;
      setCall(eventCall);
      callRef.current = eventCall;
      if (eventCall.status !== 'ACTIVE') {
        setRejoinNeeded(false);
      }
    });
  }, [hasValidCallId, numericCallId, subscribeToCallEvents]);

  useEffect(() => {
    if (!tokenInfo) return;
    const expiresAt = new Date(tokenInfo.expiresAt).getTime();
    if (Number.isNaN(expiresAt)) return;
    const delay = Math.max(30_000, expiresAt - Date.now() - 60_000);
    const timer = window.setTimeout(() => {
      callService
        .issueToken(numericCallId)
        .then((response) => {
          if (response.success && response.data) {
            tokenInfoRef.current = response.data;
            setTokenInfo(response.data);
          }
        })
        .catch(() => undefined);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [numericCallId, tokenInfo]);

  const connectToRoom = useCallback(
    async (issued: CallTokenResponse) => {
      const attempt = ++connectAttemptRef.current;
      const previous = roomRef.current;
      if (previous) {
        manualDisconnectRef.current = true;
        previous.removeAllListeners();
        try {
          await previous.disconnect();
        } catch {
          // Ignore cleanup errors from a previous connection.
        }
        roomRef.current = null;
      }
      manualDisconnectRef.current = false;

      tokenInfoRef.current = issued;
      setTokenInfo(issued);
      setConnectingError(null);
      setRejoinNeeded(false);

      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room.on(RoomEvent.Connected, () => {
        setConnectionState(room.state);
        refreshRoom();
      });
      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        setConnectionState(state);
        refreshRoom();
      });
      room.on(RoomEvent.ParticipantConnected, refreshRoom);
      room.on(RoomEvent.ParticipantDisconnected, refreshRoom);
      room.on(RoomEvent.TrackSubscribed, refreshRoom);
      room.on(RoomEvent.TrackUnsubscribed, refreshRoom);
      room.on(RoomEvent.TrackMuted, refreshRoom);
      room.on(RoomEvent.TrackUnmuted, refreshRoom);
      room.on(RoomEvent.LocalTrackPublished, refreshRoom);
      room.on(RoomEvent.LocalTrackUnpublished, refreshRoom);
      room.on(RoomEvent.ParticipantNameChanged, refreshRoom);
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        setActiveSpeakerIds(speakers.map((speaker) => speaker.identity));
        refreshRoom();
      });
      room.on(RoomEvent.Disconnected, () => {
        if (manualDisconnectRef.current) return;
        setConnectionState(ConnectionState.Disconnected);
        setScreenSharing(false);
        setMicEnabled(false);
        setCameraEnabled(false);
        refreshRoom();
        void callService
          .getCall(numericCallId)
          .then((response) => {
            if (attempt !== connectAttemptRef.current) return;
            if (response.success && response.data) {
              setCall(response.data);
              callRef.current = response.data;
              const status = response.data.myStatus;
              const cannotRejoin =
                response.data.status !== 'ACTIVE' ||
                !response.data.canJoin ||
                status === 'REMOVED' ||
                status === 'LEFT' ||
                status === 'REJECTED' ||
                status === 'MISSED';
              setRejoinNeeded(!cannotRejoin);
            } else {
              setRejoinNeeded(true);
            }
          })
          .catch(() => {
            if (attempt === connectAttemptRef.current) setRejoinNeeded(true);
          });
      });

      try {
        await room.connect(issued.url, issued.token);
        if (attempt !== connectAttemptRef.current) {
          await room.disconnect();
          return;
        }
        setConnectionState(room.state);
        refreshRoom();

        try {
          await room.localParticipant.setMicrophoneEnabled(true);
          setMicEnabled(true);
        } catch (error) {
          console.warn('Microphone could not be enabled:', error);
          setMicEnabled(false);
          toast.warning('Microphone is unavailable. You can still listen to the call.');
        }

        if (issued.call.callType === 'VIDEO') {
          try {
            await room.localParticipant.setCameraEnabled(true);
            setCameraEnabled(true);
          } catch (error) {
            console.warn('Camera could not be enabled:', error);
            setCameraEnabled(false);
            toast.warning('Camera is unavailable. You can still use audio.');
          }
        } else {
          setCameraEnabled(false);
        }
      } catch (error) {
        if (attempt !== connectAttemptRef.current) return;
        setConnectingError(getApiErrorMessage(error, 'Failed to connect to the call.'));
        setConnectionState(ConnectionState.Disconnected);
        try {
          await room.disconnect();
        } catch {
          // Ignore cleanup errors.
        }
        if (roomRef.current === room) {
          roomRef.current = null;
        }
      }
    },
    [numericCallId, refreshRoom],
  );

  const joinCall = useCallback(
    async (forceFreshToken = false) => {
      if (joiningRef.current) return;
      if (!hasValidCallId) return;
      const currentCall = callRef.current;
      if (currentCall && currentCall.status !== 'ACTIVE') return;
      joiningRef.current = true;
      setJoining(true);
      setConnectingError(null);
      try {
        let issued = forceFreshToken ? null : tokenInfoRef.current;
        const needsFreshToken =
          !issued || new Date(issued.expiresAt).getTime() <= Date.now() + 5000;
        if (needsFreshToken) {
          const response = await callService.issueToken(numericCallId);
          if (!response.success || !response.data) {
            throw new Error(response.message || 'Failed to issue a call token.');
          }
          issued = response.data;
          tokenInfoRef.current = issued;
          setTokenInfo(issued);
          setCall(issued.call);
          callRef.current = issued.call;
        }
        if (!issued) {
          throw new Error('Failed to issue a call token.');
        }
        await connectToRoom(issued);
      } catch (error) {
        setConnectingError(getApiErrorMessage(error, 'Failed to join the call.'));
      } finally {
        joiningRef.current = false;
        setJoining(false);
      }
    },
    [connectToRoom, hasValidCallId, numericCallId],
  );

  useEffect(() => {
    if (!call) return;
    if (call.status !== 'ACTIVE') return;
    if (!call.canJoin) return;
    if (roomRef.current || joiningRef.current || leftRef.current) return;
    void joinCall(false);
  }, [call, joinCall]);

  useEffect(() => {
    if (!call || call.status === 'ACTIVE') return;
    setRejoinNeeded(false);
    const room = roomRef.current;
    if (!room) return;
    manualDisconnectRef.current = true;
    roomRef.current = null;
    void room.disconnect();
  }, [call]);

  const disconnectLocalRoom = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;
    manualDisconnectRef.current = true;
    roomRef.current = null;
    room.removeAllListeners();
    void room.disconnect();
  }, []);

  const leaveCurrentCall = useCallback(
    async (markEnded = false) => {
      if (leftRef.current) return;
      leftRef.current = true;
      if (markEnded) explicitEndRef.current = true;
      disconnectLocalRoom();
      try {
        await callService.leave(numericCallId);
      } catch {
        // Leaving is best-effort; the backend cleanup job handles stale calls.
      }
    },
    [disconnectLocalRoom, numericCallId],
  );

  const handleLeave = useCallback(async () => {
    await leaveCurrentCall(false);
    navigate('/calls');
  }, [leaveCurrentCall, navigate]);

  const handleEndCall = useCallback(async () => {
    if (leftRef.current) return;
    const current = callRef.current;
    if (!current) return;
    const hasActiveOther =
      current.participants?.some(
        (participant) =>
          participant.userId !== userProfile?.id &&
          (participant.status === 'JOINED' || participant.status === 'ACCEPTED'),
      ) ?? false;
    leftRef.current = true;
    explicitEndRef.current = true;
    disconnectLocalRoom();
    setBusyControl('end');
    try {
      if (hasActiveOther) {
        await callService.end(numericCallId);
      } else {
        await callService.cancel(numericCallId);
      }
      navigate('/calls');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to end the call.'));
      leftRef.current = false;
      explicitEndRef.current = false;
      setBusyControl(null);
    }
  }, [disconnectLocalRoom, navigate, numericCallId, userProfile?.id]);

  useEffect(() => {
    return () => {
      if (leftRef.current) return;
      leftRef.current = true;
      const room = roomRef.current;
      if (room) {
        manualDisconnectRef.current = true;
        room.removeAllListeners();
        void room.disconnect();
        roomRef.current = null;
      }
      if (callRef.current && callRef.current.status === 'ACTIVE' && !explicitEndRef.current) {
        void callService.leave(numericCallId).catch(() => undefined);
      }
    };
  }, [numericCallId]);

  useEffect(() => {
    if (!hasValidCallId) return;
    const handlePageHide = () => {
      if (leftRef.current) return;
      const current = callRef.current;
      if (!current || current.status !== 'ACTIVE') return;
      leftRef.current = true;
      const token = getToken();
      if (!token) return;
      void fetch(`${API_BASE_URL.replace(/\/+$/, '')}/calls/${numericCallId}/leave`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      }).catch(() => undefined);
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        leftRef.current = false;
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [hasValidCallId, numericCallId]);

  const toggleMicrophone = async () => {
    const room = roomRef.current;
    if (!room || busyControl) return;
    const next = !micEnabled;
    setBusyControl('mic');
    try {
      await room.localParticipant.setMicrophoneEnabled(next);
      setMicEnabled(next);
      refreshRoom();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update the microphone.'));
    } finally {
      setBusyControl(null);
    }
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room || busyControl) return;
    const next = !cameraEnabled;
    setBusyControl('camera');
    try {
      await room.localParticipant.setCameraEnabled(next);
      setCameraEnabled(next);
      refreshRoom();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not update the camera.'));
    } finally {
      setBusyControl(null);
    }
  };

  const toggleScreenShare = async () => {
    const room = roomRef.current;
    if (!room || busyControl) return;
    const next = !screenSharing;
    setBusyControl('screen');
    try {
      await room.localParticipant.setScreenShareEnabled(next);
      setScreenSharing(next);
      refreshRoom();
    } catch (error) {
      if (!(error instanceof Error && error.name === 'NotAllowedError')) {
        toast.error(getApiErrorMessage(error, 'Could not share the screen.'));
      }
    } finally {
      setBusyControl(null);
    }
  };

  const handleAcceptInvitation = async () => {
    if (inviteBusy) return;
    setInviteBusy('accept');
    try {
      const response = await callService.accept(numericCallId);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to accept the call.');
      }
      removeIncoming(numericCallId);
      setCall(response.data);
      callRef.current = response.data;
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to accept the call.'));
      removeIncoming(numericCallId);
    } finally {
      setInviteBusy(null);
    }
  };

  const handleRejectInvitation = async () => {
    if (inviteBusy) return;
    setInviteBusy('reject');
    try {
      await callService.reject(numericCallId);
      removeIncoming(numericCallId);
      toast.info('Call declined.');
      navigate('/calls');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to decline the call.'));
      removeIncoming(numericCallId);
    } finally {
      setInviteBusy(null);
    }
  };

  const handleRemoveParticipant = async (participant: CallParticipant) => {
    if (!call || busyControl === `remove-${participant.userId}`) return;
    setBusyControl(`remove-${participant.userId}`);
    try {
      const response = await callService.removeParticipant(call.id, participant.userId);
      if (response.success && response.data) {
        setCall(response.data);
        callRef.current = response.data;
        toast.success(`${getDisplayName(participant)} was removed from the call.`);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to remove participant.'));
    } finally {
      setBusyControl(null);
    }
  };

  const currentUserId = userProfile?.id;
  const otherParticipant = useMemo(() => {
    if (!call) return null;
    if (call.type === 'DIRECT') {
      return (
        call.participants.find((participant) => participant.userId !== currentUserId) ??
        call.host
      );
    }
    return null;
  }, [call, currentUserId]);

  const displayName =
    call?.type === 'GROUP'
      ? call.title || 'Group call'
      : getDisplayName(otherParticipant ?? call?.host);
  const isVideo = call?.callType === 'VIDEO';
  const room = roomRef.current;

  // LiveKit room objects are mutable, so derive tiles directly on each render
  // (roomVersion state bumps whenever LiveKit emits a room/track event).
  void roomVersion;
  const tiles: CallTileData[] = [];
  const liveIdentities = new Set<string>();
  if (room) {
    const local = room.localParticipant;
    const localCallParticipant = call?.participants.find(
      (participant) => participant.userId === currentUserId,
    );
    liveIdentities.add(local.identity);
    tiles.push({
      identity: local.identity,
      name: getDisplayName(localCallParticipant) || tokenInfo?.name || 'You',
      isLocal: true,
      videoTrack: local.getTrackPublication(Track.Source.Camera)?.track ?? null,
      screenTrack: local.getTrackPublication(Track.Source.ScreenShare)?.track ?? null,
      audioTrack: null,
      micMuted: !local.isMicrophoneEnabled,
      isSpeaking: activeSpeakerIds.includes(local.identity),
      role: localCallParticipant?.role ?? null,
    });

    room.remoteParticipants.forEach((participant) => {
      liveIdentities.add(participant.identity);
      const remoteCallParticipant = call?.participants.find(
        (item) => `user_${item.userId}` === participant.identity,
      );
      tiles.push({
        identity: participant.identity,
        name:
          participant.name ||
          getDisplayName(remoteCallParticipant) ||
          participant.identity,
        isLocal: false,
        videoTrack: participant.getTrackPublication(Track.Source.Camera)?.track ?? null,
        screenTrack: participant.getTrackPublication(Track.Source.ScreenShare)?.track ?? null,
        audioTrack: participant.getTrackPublication(Track.Source.Microphone)?.track ?? null,
        micMuted: !participant.isMicrophoneEnabled,
        isSpeaking: activeSpeakerIds.includes(participant.identity),
        role: remoteCallParticipant?.role ?? null,
      });
    });
  }

  const sortedCallParticipants = useMemo(() => {
    if (!call) return [];
    const order: Record<string, number> = {
      JOINED: 0,
      ACCEPTED: 1,
      INVITED: 2,
      LEFT: 3,
      MISSED: 4,
      REJECTED: 5,
      REMOVED: 6,
    };
    return [...call.participants].sort((a, b) => {
      if (a.role !== b.role) return a.role === 'HOST' ? -1 : 1;
      return (order[a.status] ?? 9) - (order[b.status] ?? 9);
    });
  }, [call]);

  const isConnected =
    connectionState === ConnectionState.Connected ||
    connectionState === ConnectionState.Reconnecting ||
    connectionState === ConnectionState.SignalReconnecting;

  const renderShell = (content: ReactNode) => (
    <main className="flex min-h-[100dvh] flex-col bg-[#0a0f1a] text-white">{content}</main>
  );

  if (loading) {
    return renderShell(
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-white/70">
        <Loader2 size={22} className="animate-spin" />
        Loading call...
      </div>,
    );
  }

  if (pageError || !call) {
    return renderShell(
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
          <PhoneOff size={24} />
        </div>
        <div>
          <h1 className="text-lg font-semibold">Call unavailable</h1>
          <p className="mt-1 text-sm text-white/60">{pageError || 'Call not found.'}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/calls')}
          className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
        >
          <ArrowLeft size={16} />
          Back to calls
        </button>
      </div>,
    );
  }

  if (call.status !== 'ACTIVE') {
    const removed = call.myStatus === 'REMOVED';
    const message = removed
      ? 'You were removed from this call.'
      : call.endReason === 'rejected'
        ? 'The call was declined.'
        : call.endReason === 'cancelled' || call.endReason === 'no-answer'
          ? 'The call was cancelled.'
          : 'This call has ended.';
    return renderShell(
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <Avatar src={otherParticipant?.profile} name={displayName} size="xl" />
        <div>
          <h1 className="text-xl font-bold">{displayName}</h1>
          <p className="mt-1 text-sm text-white/60">{message}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/calls')}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
          >
            <ArrowLeft size={16} />
            Call history
          </button>
          <button
            type="button"
            onClick={() => navigate('/chats')}
            className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
          >
            Back to chats
          </button>
        </div>
      </div>,
    );
  }

  if (!call.canJoin && call.myStatus === 'INVITED') {
    const inviter = call.host;
    return renderShell(
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <Avatar src={inviter?.profile} name={getDisplayName(inviter)} size="xl" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
            Incoming {isVideo ? 'video' : 'audio'} call
          </p>
          <h1 className="mt-1 flex items-center justify-center gap-1.5 text-xl font-bold">
            {getDisplayName(inviter)}
            {inviter?.verified && <VerifiedBadge size="sm" />}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void handleRejectInvitation()}
            disabled={inviteBusy !== null}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            <PhoneOff size={18} />
            Decline
          </button>
          <button
            type="button"
            onClick={() => void handleAcceptInvitation()}
            disabled={inviteBusy !== null}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isVideo ? <Video size={18} /> : <Phone size={18} />}
            Accept
          </button>
        </div>
      </div>,
    );
  }

  const canRemoveParticipants = call.myRole === 'HOST';

  return renderShell(
    <>
      <header className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-slate-950/70 px-3 py-3 backdrop-blur sm:px-5">
        <button
          type="button"
          onClick={() => void handleLeave()}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Leave call and go back"
        >
          <ArrowLeft size={19} />
        </button>
        <Avatar
          src={call.type === 'DIRECT' ? otherParticipant?.profile : undefined}
          name={displayName}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 truncate text-sm font-semibold sm:text-base">
            <span className="truncate">{displayName}</span>
            {call.type === 'GROUP' && (
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/70">
                Group
              </span>
            )}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/60">
            {isVideo ? <Video size={12} /> : <Phone size={12} />}
            {isVideo ? 'Video call' : 'Audio call'}
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionState === ConnectionState.Connected
                    ? 'bg-emerald-400'
                    : connectionState === ConnectionState.Reconnecting ||
                        connectionState === ConnectionState.SignalReconnecting
                      ? 'bg-amber-400'
                      : 'bg-slate-400'
                }`}
              />
              {connectionState === ConnectionState.Connected
                ? 'Connected'
                : connectionState === ConnectionState.Reconnecting ||
                    connectionState === ConnectionState.SignalReconnecting
                  ? 'Reconnecting...'
                  : 'Connecting...'}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="relative inline-flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
          aria-label="Show participants"
        >
          <Users size={16} />
          <span className="tabular-nums">{sortedCallParticipants.length}</span>
        </button>
      </header>

      <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {tiles.length > 0 && isConnected ? (
          <div
            className={`mx-auto grid w-full max-w-6xl flex-1 auto-rows-fr gap-3 overflow-y-auto p-3 sm:p-5 ${
              tiles.length === 1
                ? 'grid-cols-1 content-center'
                : tiles.length <= 4
                  ? 'grid-cols-1 content-center sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {tiles.map((tile) => (
              <ParticipantTile key={tile.identity} tile={tile} />
            ))}
            {tiles.length === 1 && (
              <div className="pointer-events-none flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 px-4 py-10 text-center">
                <Avatar
                  src={otherParticipant?.profile}
                  name={displayName}
                  size="lg"
                />
                <p className="text-sm font-medium text-white/80">
                  {call.type === 'DIRECT'
                    ? `Waiting for ${displayName} to join...`
                    : 'Waiting for other participants to join...'}
                </p>
                {call.type === 'GROUP' && call.canInvite && (
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    className="pointer-events-auto mt-1 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    Invite friends
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            {connectingError ? (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
                  <PhoneOff size={24} />
                </div>
                <p className="text-sm text-white/80">{connectingError}</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void joinCall(true)}
                    disabled={joining}
                    className="inline-flex items-center gap-2 rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
                  >
                    <Loader2 size={15} className="animate-spin" /> Rejoin call
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLeave()}
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
                  >
                    Leave
                  </button>
                </div>
              </>
            ) : rejoinNeeded ? (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 text-amber-300">
                  <PhoneOff size={24} />
                </div>
                <p className="text-sm text-white/80">
                  Connection lost. Your call is still active.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void joinCall(true)}
                    disabled={joining}
                    className="inline-flex items-center gap-2 rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60"
                  >
                    {joining ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Phone size={15} />
                    )}
                    Rejoin call
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLeave()}
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
                  >
                    Leave
                  </button>
                </div>
              </>
            ) : (
              <>
                <Loader2 size={24} className="animate-spin text-indigo-300" />
                <p className="text-sm text-white/70">
                  {joining ? 'Connecting to call...' : 'Preparing your call...'}
                </p>
              </>
            )}
          </div>
        )}
      </section>

      <footer className="shrink-0 border-t border-white/10 bg-slate-950/80 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => void toggleMicrophone()}
            disabled={!isConnected || busyControl !== null}
            className={`inline-flex h-12 w-12 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
              micEnabled ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-rose-600 text-white hover:bg-rose-700'
            }`}
            title={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
            aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
            aria-pressed={!micEnabled}
          >
            {micEnabled ? <Mic size={19} /> : <MicOff size={19} />}
          </button>

          <button
            type="button"
            onClick={() => void toggleCamera()}
            disabled={!isConnected || busyControl !== null}
            className={`inline-flex h-12 w-12 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${
              cameraEnabled
                ? 'bg-white/10 text-white hover:bg-white/20'
                : 'bg-rose-600 text-white hover:bg-rose-700'
            }`}
            title={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
            aria-label={cameraEnabled ? 'Turn camera off' : 'Turn camera on'}
            aria-pressed={!cameraEnabled}
          >
            {cameraEnabled ? <Camera size={19} /> : <CameraOff size={19} />}
          </button>

          <button
            type="button"
            onClick={() => void toggleScreenShare()}
            disabled={!isConnected || busyControl !== null}
            className={`inline-flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-40 ${
              screenSharing
                ? 'bg-indigo-500 text-white hover:bg-indigo-400'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
            title={screenSharing ? 'Stop screen sharing' : 'Share screen'}
            aria-label={screenSharing ? 'Stop screen sharing' : 'Share screen'}
          >
            {screenSharing ? <ScreenShareOff size={18} /> : <ScreenShare size={18} />}
            <span className="hidden sm:inline">
              {screenSharing ? 'Stop sharing' : 'Share'}
            </span>
          </button>

          {call.canInvite && (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              disabled={!isConnected}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-40"
              title="Invite participants"
              aria-label="Invite participants"
            >
              <Users size={18} />
              <span className="hidden sm:inline">Invite</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => (call.canEnd ? void handleEndCall() : void handleLeave())}
            disabled={busyControl === 'end'}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
            title={call.canEnd ? 'End call' : 'Leave call'}
            aria-label={call.canEnd ? 'End call' : 'Leave call'}
          >
            <PhoneOff size={18} />
            {call.canEnd ? 'End' : 'Leave'}
          </button>
        </div>
      </footer>

      {panelOpen && (
        <div
          className="fixed inset-0 z-[70] flex justify-end bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-label="Call participants"
          onClick={() => setPanelOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-slate-950 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users size={17} />
                Participants
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums text-white/70">
                  {sortedCallParticipants.length}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="rounded-full px-2 py-1 text-xs font-medium text-white/70 hover:bg-white/10 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <ul className="space-y-2">
                {sortedCallParticipants.map((participant) => {
                  const name = getDisplayName(participant);
                  const isOnline = liveIdentities.has(`user_${participant.userId}`);
                  const isSelf = participant.userId === currentUserId;
                  const removable =
                    canRemoveParticipants &&
                    !isSelf &&
                    participant.status !== 'LEFT' &&
                    participant.status !== 'REMOVED' &&
                    participant.status !== 'REJECTED' &&
                    participant.status !== 'MISSED';
                  const statusLabel =
                    participant.status === 'JOINED'
                      ? 'In call'
                      : participant.status === 'ACCEPTED'
                        ? 'Joining'
                        : participant.status === 'INVITED'
                          ? 'Invited'
                          : participant.status === 'LEFT'
                            ? 'Left'
                            : participant.status === 'REJECTED'
                              ? 'Declined'
                              : participant.status === 'REMOVED'
                                ? 'Removed'
                                : 'Missed';
                  return (
                    <li
                      key={participant.userId}
                      className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
                    >
                      <div className="relative shrink-0">
                        <Avatar
                          src={participant.profile}
                          name={name}
                          size="sm"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${
                            isOnline ? 'bg-emerald-400' : 'bg-slate-600'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 truncate text-sm font-semibold text-white">
                          <span className="truncate">{name}</span>
                          {participant.verified && <VerifiedBadge size="xs" />}
                          {isSelf && <span className="text-white/50">(You)</span>}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/60">
                          <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-medium uppercase tracking-wide">
                            {participant.role === 'HOST' ? 'Host' : 'Guest'}
                          </span>
                          {isOnline ? 'In call' : statusLabel}
                        </p>
                      </div>
                      {removable && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveParticipant(participant)}
                          disabled={busyControl === `remove-${participant.userId}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-600/20 px-2.5 text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-600/30 disabled:opacity-50"
                          title={`Remove ${name}`}
                          aria-label={`Remove ${name} from call`}
                        >
                          <UserMinus size={14} />
                          Remove
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
            {call.canInvite && (
              <div className="border-t border-white/10 p-3">
                <button
                  type="button"
                  onClick={() => setInviteOpen(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400"
                >
                  <Users size={16} />
                  Invite friends
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {inviteOpen && call.canInvite && (
        <InviteCallParticipantsModal
          callId={call.id}
          existingParticipantIds={call.participants.map((participant) => participant.userId)}
          onClose={() => setInviteOpen(false)}
          onInvited={(updatedCall) => {
            setCall(updatedCall);
            callRef.current = updatedCall;
            setInviteOpen(false);
          }}
        />
      )}
    </>,
  );
};

export default CallPage;
