import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  MessageSquarePlus,
  Paperclip,
  Phone,
  PhoneCall,
  Send,
  Store,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import BottomNav from '../components/BottomNav';
import Avatar from '../components/Avatar';
import VerifiedBadge from '../components/VerifiedBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import NewChatModal from '../components/NewChatModal';
import { useAppContext } from '../context/appContext';
import { useChatContext } from '../context/chatContext';
import { useCallContext } from '../context/callContext';
import { chatService } from '../service/chatService';
import type { ChatConversation, ChatMessage, ChatReadReceiptEvent } from '../types/chat';
import { formatPrice } from '../types/marketplace';
import { getApiErrorMessage } from '../lib/apiError';
import { formatPostTime, getDisplayName } from '../lib/format';
import {
  isSoundEnabled,
  setSoundEnabled,
  subscribeToSoundPreference,
} from '../lib/sound';
import { useSeo } from '../lib/seo';

const MESSAGES_PAGE_SIZE = 30;
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

const formatMessageTime = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const formatLastSeenLabel = (value?: string | null): string => {
  if (!value) return 'Offline';
  const formatted = formatPostTime(value);
  if (formatted === 'now') return 'Last seen just now';
  if (/^\d+[mhd]$/.test(formatted)) return `Last seen ${formatted} ago`;
  return `Last seen ${formatted}`;
};

const applyReadReceiptToMessages = (
  messages: ChatMessage[],
  receipt: ChatReadReceiptEvent,
  currentUserId?: number,
): ChatMessage[] => {
  if (!currentUserId) return messages;
  const receiptIds = new Set(receipt.messageIds ?? []);
  const readAtMs = new Date(receipt.readAt).getTime();
  return messages.map((message) => {
    if (message.isRead || message.sender?.userId !== currentUserId) return message;
    const matches = receiptIds.size > 0
      ? receiptIds.has(message.id)
      : !Number.isNaN(readAtMs) && new Date(message.createdAt).getTime() <= readAtMs;
    if (!matches) return message;
    return { ...message, isRead: true, readAt: receipt.readAt };
  });
};

const Chat = () => {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const { userProfile, setIsPostModelOpen } = useAppContext();
  const { startDirectCall } = useCallContext();
  const {
    conversations,
    loading: conversationsLoading,
    loaded,
    hasMore,
    presenceByUserId,
    refreshConversations,
    loadMoreConversations,
    markConversationRead,
    setConversationMuted,
    setActiveConversationId,
    subscribeToMessages,
    subscribeToReadReceipts,
  } = useChatContext();

  const numericConversationId = Number(conversationId);
  const hasValidConversationId =
    Number.isInteger(numericConversationId) && numericConversationId > 0;

  const [activeConversation, setActiveConversation] = useState<ChatConversation | null>(null);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [messagePage, setMessagePage] = useState(0);
  const [composerText, setComposerText] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [muteBusy, setMuteBusy] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => isSoundEnabled());

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const readReceiptRef = useRef<ChatReadReceiptEvent | null>(null);

  useEffect(() => subscribeToSoundPreference(setSoundEnabledState), []);

  const handleToggleSound = () => {
    setSoundEnabled(!soundEnabled);
  };

  useSeo({
    title: 'Chats',
    description: 'Chat with friends and marketplace sellers on khsocial.',
    path: conversationId ? `/chats/${conversationId}` : '/chats',
  });

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    });
  }, []);

  useEffect(() => {
    void refreshConversations();
  }, [refreshConversations]);

  useEffect(() => {
    readReceiptRef.current = null;
    if (!conversationId) {
      setActiveConversationId(null);
      setActiveConversation(null);
      setMessages([]);
      setHasMoreMessages(false);
      setMessagePage(0);
      setComposerText('');
      setAttachment(null);
      return;
    }

    if (!hasValidConversationId) {
      navigate('/chats', { replace: true });
      return;
    }

    let active = true;
    setActiveConversationId(numericConversationId);
    setActiveConversation(null);
    setMessages([]);
    setHasMoreMessages(false);
    setMessagePage(0);
    setComposerText('');
    setAttachment(null);
    setConversationLoading(true);
    setMessagesLoading(true);

    Promise.all([
      chatService.getConversation(numericConversationId),
      chatService.getMessages(numericConversationId, 0, MESSAGES_PAGE_SIZE),
    ])
      .then(([conversationResponse, messagesResponse]) => {
        if (!active) return;
        if (conversationResponse.success && conversationResponse.data) {
          setActiveConversation(conversationResponse.data);
        }
        if (messagesResponse.success && messagesResponse.data) {
          setMessages([...(messagesResponse.data.content ?? [])].reverse());
          setHasMoreMessages(messagesResponse.data.hasNext);
          setMessagePage(messagesResponse.data.page);
        }
        scrollToBottom();
      })
      .catch((error) => {
        if (!active) return;
        toast.error(getApiErrorMessage(error, 'Failed to load conversation.'));
        setActiveConversation(null);
      })
      .finally(() => {
        if (!active) return;
        setConversationLoading(false);
        setMessagesLoading(false);
      });

    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      void markConversationRead(numericConversationId);
    }

    return () => {
      active = false;
      setActiveConversationId(null);
    };
  }, [
    conversationId,
    hasValidConversationId,
    markConversationRead,
    navigate,
    numericConversationId,
    scrollToBottom,
    setActiveConversationId,
  ]);

  useEffect(() => {
    if (!hasValidConversationId) return;
    const visible = () =>
      typeof document === 'undefined' || document.visibilityState === 'visible';
    const syncActiveState = (isVisible: boolean) => {
      if (isVisible) {
        void chatService.markConversationActive(numericConversationId).catch(() => undefined);
      } else {
        void chatService.clearConversationActive(numericConversationId).catch(() => undefined);
      }
    };

    syncActiveState(visible());

    const handleVisibilityChange = () => {
      const isVisible = visible();
      syncActiveState(isVisible);
      if (isVisible) {
        void markConversationRead(numericConversationId);
      }
    };

    // Keep the server-side active-conversation state fresh while the chat
    // remains open and visible so alerts stay suppressed without a stale TTL.
    const heartbeat = window.setInterval(() => {
      if (visible()) {
        void chatService.markConversationActive(numericConversationId).catch(() => undefined);
      }
    }, 60_000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void chatService.clearConversationActive(numericConversationId).catch(() => undefined);
    };
  }, [hasValidConversationId, markConversationRead, numericConversationId]);

  useEffect(() => {
    const listItem = conversations.find((item) => item.id === numericConversationId);
    if (!listItem || typeof listItem.muted !== 'boolean') return;
    setActiveConversation((prev) =>
      prev && prev.id === numericConversationId && Boolean(prev.muted) !== listItem.muted
        ? { ...prev, muted: listItem.muted }
        : prev,
    );
  }, [conversations, numericConversationId]);

  useEffect(() => {
    if (!hasValidConversationId) return;
    const unsubscribe = subscribeToMessages((incoming) => {
      if (incoming.conversationId !== numericConversationId) return;
      setMessages((prev) => {
        if (prev.some((message) => message.id === incoming.id)) return prev;
        const next = [...prev, incoming];
        return readReceiptRef.current
          ? applyReadReceiptToMessages(next, readReceiptRef.current, userProfile?.id)
          : next;
      });
      if (
        incoming.sender?.userId !== userProfile?.id &&
        (typeof document === 'undefined' || document.visibilityState === 'visible')
      ) {
        void markConversationRead(numericConversationId);
      }
      scrollToBottom('smooth');
    });
    return unsubscribe;
  }, [
    hasValidConversationId,
    markConversationRead,
    numericConversationId,
    scrollToBottom,
    subscribeToMessages,
    userProfile?.id,
  ]);

  useEffect(() => {
    if (!hasValidConversationId) return;
    return subscribeToReadReceipts((receipt) => {
      if (receipt.conversationId !== numericConversationId) return;
      readReceiptRef.current = receipt;
      setMessages((prev) => applyReadReceiptToMessages(prev, receipt, userProfile?.id));
    });
  }, [hasValidConversationId, numericConversationId, subscribeToReadReceipts, userProfile?.id]);

  const conversation = useMemo(
    () =>
      activeConversation ??
      conversations.find((item) => item.id === numericConversationId) ??
      null,
    [activeConversation, conversations, numericConversationId],
  );

  const handleLoadOlder = async () => {
    if (loadingOlder || !hasMoreMessages || !hasValidConversationId) return;
    setLoadingOlder(true);
    try {
      const response = await chatService.getMessages(
        numericConversationId,
        messagePage + 1,
        MESSAGES_PAGE_SIZE,
      );
      if (response.success && response.data) {
        const olderMessages = [...(response.data.content ?? [])].reverse();
        setMessages((prev) => [...olderMessages, ...prev]);
        setMessagePage(response.data.page);
        setHasMoreMessages(response.data.hasNext);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to load older messages.'));
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const content = composerText.trim();
    if ((!content && !attachment) || sending || !hasValidConversationId) return;

    setSending(true);
    try {
      const response = await chatService.sendMessage(numericConversationId, {
        content,
        attachment,
      });
      if (response.success && response.data) {
        const sent = response.data;
        setMessages((prev) => {
          if (prev.some((message) => message.id === sent.id)) return prev;
          const next = [...prev, sent];
          return readReceiptRef.current
            ? applyReadReceiptToMessages(next, readReceiptRef.current, userProfile?.id)
            : next;
        });
        setComposerText('');
        setAttachment(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        scrollToBottom('smooth');
      } else {
        toast.error(response.message || 'Failed to send message.');
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to send message.'));
    } finally {
      setSending(false);
    }
  };

  const handleAttachmentChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error('Attachment must be 25 MB or smaller.');
      event.target.value = '';
      return;
    }
    const isSupported =
      file.type.startsWith('image/') ||
      file.type.startsWith('audio/') ||
      file.type.startsWith('video/');
    if (!isSupported) {
      toast.error('Attachment must be an image, audio, or video file.');
      event.target.value = '';
      return;
    }
    setAttachment(file);
  };

  const handleDeleteConversation = async () => {
    if (!hasValidConversationId || deleting) return;
    setDeleting(true);
    try {
      await chatService.deleteConversation(numericConversationId);
      toast.success('Conversation deleted.');
      setConfirmDeleteOpen(false);
      await refreshConversations();
      navigate('/chats', { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to delete conversation.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenConversation = (opened: ChatConversation) => {
    navigate(`/chats/${opened.id}`);
  };

  const handleToggleMute = async () => {
    if (!hasValidConversationId || muteBusy) return;
    const nextMuted = !(conversation?.muted ?? false);
    setMuteBusy(true);
    try {
      const updated = await setConversationMuted(numericConversationId, nextMuted);
      setActiveConversation((prev) =>
        prev && prev.id === updated.id ? { ...prev, ...updated } : prev,
      );
      toast.success(nextMuted ? 'Conversation muted.' : 'Conversation unmuted.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to update conversation mute setting.'));
    } finally {
      setMuteBusy(false);
    }
  };

  const handleStartCall = (callType: 'AUDIO' | 'VIDEO') => {
    const targetId = conversation?.otherParticipant?.userId;
    if (!targetId) return;
    void startDirectCall(targetId, callType).catch(() => undefined);
  };

  const otherParticipant = conversation?.otherParticipant ?? null;
  const otherName = getDisplayName(otherParticipant);
  const currentUserId = userProfile?.id;
  const otherParticipantId = otherParticipant?.userId ?? null;
  const otherPresence = otherParticipantId ? presenceByUserId[otherParticipantId] : undefined;
  const otherOnline = otherPresence?.online ?? Boolean(conversation?.otherParticipantOnline);
  const otherLastSeenAt =
    otherPresence?.lastSeenAt ?? conversation?.otherParticipantLastSeenAt ?? null;
  const otherPresenceLabel = otherOnline ? 'Online' : formatLastSeenLabel(otherLastSeenAt);

  const renderAttachment = (message: ChatMessage) => {
    if (!message.attachmentUrl) return null;

    if (message.type === 'IMAGE') {
      return (
        <a
          href={message.attachmentUrl}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-xl"
        >
          <img
            src={message.attachmentUrl}
            alt={message.attachmentName || 'Chat image'}
            loading="lazy"
            className="max-h-72 max-w-full object-cover"
          />
        </a>
      );
    }

    if (message.type === 'AUDIO') {
      return <audio controls src={message.attachmentUrl} className="max-w-[240px]" />;
    }

    if (message.type === 'VIDEO') {
      return (
        <video
          controls
          src={message.attachmentUrl}
          className="max-h-72 max-w-full rounded-xl"
        />
      );
    }

    return (
      <a
        href={message.attachmentUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-sm underline"
      >
        <Paperclip size={14} />
        {message.attachmentName || 'Open attachment'}
      </a>
    );
  };

  return (
    <main className="flex h-[100dvh] flex-col overflow-hidden bg-page">
      <Navbar className="shrink-0 md:hidden" />

      <div className="mx-auto flex min-h-0 w-full max-w-[1230px] flex-1 justify-center pb-14 md:pb-0">
        <aside className="sticky top-0 z-40 hidden h-screen w-[72px] shrink-0 border-r border-line md:block desk:w-[260px]">
          <Sidebar onOpenPost={() => setIsPostModelOpen?.(true)} />
        </aside>

        <section className="flex min-h-0 w-full max-w-[970px] flex-1">
          {/* Conversation list */}
          <div
            className={`${
              hasValidConversationId ? 'hidden md:flex' : 'flex'
            } min-h-0 w-full flex-col border-r border-line bg-surface md:w-[320px] md:shrink-0 desk:w-[350px]`}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-3.5">
              <div className="min-w-0">
                <h1 className="flex items-center gap-2 text-lg font-bold text-ink">
                  <MessageCircle size={20} className="text-brand" />
                  Chats
                </h1>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  to="/calls"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:bg-hover hover:text-ink"
                  title="Call history"
                  aria-label="Call history"
                >
                  <PhoneCall size={16} />
                </Link>
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:bg-hover hover:text-ink"
                  title={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
                  aria-label={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
                  aria-pressed={!soundEnabled}
                >
                  {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--brand)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] dark:text-slate-950"
                >
                  <MessageSquarePlus size={16} />
                  New chat
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
              {conversationsLoading && !loaded ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
                  <Loader2 size={17} className="animate-spin" />
                  Loading conversations...
                </div>
              ) : conversations.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-muted">
                    <MessageCircle size={20} />
                  </div>
                  <p className="text-sm font-semibold text-ink">No conversations yet</p>
                  <p className="mt-1 text-xs text-muted">
                    Start a chat from a profile or a marketplace listing.
                  </p>
                  <button
                    type="button"
                    onClick={() => setNewChatOpen(true)}
                    className="btn mt-4 text-xs"
                  >
                    Start a chat
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {conversations.map((item) => {
                    const name = getDisplayName(item.otherParticipant);
                    const isSelected = item.id === numericConversationId;
                    const participantId = item.otherParticipant?.userId;
                    const isOnline = participantId
                      ? (presenceByUserId[participantId]?.online ??
                          Boolean(item.otherParticipantOnline))
                      : false;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => navigate(`/chats/${item.id}`)}
                          className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${
                            isSelected ? 'bg-brand-soft/70' : 'hover:bg-hover/70'
                          }`}
                        >
                          <span
                            className="relative shrink-0"
                            title={isOnline ? 'Online' : 'Offline'}
                          >
                            <Avatar
                              src={item.otherParticipant?.profile}
                              name={name}
                              size="md"
                            />
                            <span
                              className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-[var(--bg-surface)] ${
                                isOnline ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                              }`}
                              aria-hidden="true"
                            />
                            {isOnline && <span className="sr-only">Online</span>}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="flex min-w-0 items-center gap-1 truncate text-sm font-semibold text-ink">
                                <span className="truncate">{name}</span>
                                {item.otherParticipant?.verified && <VerifiedBadge size="xs" />}
                                {item.muted && (
                                  <BellOff
                                    size={12}
                                    className="shrink-0 text-muted"
                                    aria-label="Muted"
                                  />
                                )}
                              </span>
                              <span className="shrink-0 text-[11px] text-muted">
                                {formatPostTime(item.lastMessageAt)}
                              </span>
                            </span>
                            <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                              {item.listing && (
                                <Store size={12} className="shrink-0 text-brand" />
                              )}
                              <span className="truncate">
                                {item.listing ? `${item.listing.title} · ` : ''}
                                {item.lastMessagePreview || 'Start the conversation'}
                              </span>
                            </span>
                          </span>
                          {item.unreadCount > 0 && (
                            <span className="mt-1 flex min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[var(--brand)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums dark:text-slate-950">
                              {item.unreadCount > 99 ? '99+' : item.unreadCount}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {hasMore && (
                <div className="border-t border-line p-2 text-center">
                  <button
                    type="button"
                    disabled={conversationsLoading}
                    onClick={() => void loadMoreConversations()}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-50"
                  >
                    {conversationsLoading && <Loader2 size={13} className="animate-spin" />}
                    Load more
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Thread */}
          <div
            className={`${
              hasValidConversationId ? 'flex' : 'hidden md:flex'
            } min-h-0 min-w-0 flex-1 flex-col bg-page`}
          >
            {!hasValidConversationId ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-subtle text-muted">
                  <MessageCircle size={26} />
                </div>
                <h2 className="text-base font-semibold text-ink">Your messages</h2>
                <p className="mt-1 max-w-xs text-sm text-muted">
                  Select a conversation or start a new chat with a friend or marketplace seller.
                </p>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="btn mt-4 gap-1.5 text-sm"
                >
                  <MessageSquarePlus size={16} />
                  New chat
                </button>
              </div>
            ) : (
              <>
                {/* Thread header */}
                <div className="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-3 py-3 sm:px-4">
                  <button
                    type="button"
                    onClick={() => navigate('/chats')}
                    className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink md:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={19} />
                  </button>

                  {conversationLoading && !conversation ? (
                    <div className="flex items-center gap-2 text-sm text-muted">
                      <Loader2 size={17} className="animate-spin" />
                      Loading conversation...
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const nickname = otherParticipant?.nickname?.replace(/^@+/, '').trim();
                          if (nickname) navigate(`/${encodeURIComponent(nickname)}`);
                        }}
                        disabled={!otherParticipant?.nickname}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default"
                      >
                        <Avatar
                          src={otherParticipant?.profile}
                          name={otherName}
                          size="sm"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 truncate text-sm font-semibold text-ink">
                            <span className="truncate">{otherName}</span>
                            {otherParticipant?.verified && <VerifiedBadge size="xs" />}
                          </span>
                          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs">
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 font-medium ${
                                otherOnline
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-muted'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  otherOnline ? 'bg-emerald-500' : 'bg-slate-400'
                                }`}
                              />
                              {otherPresenceLabel}
                            </span>
                            {conversation?.listing && (
                              <span className="truncate text-muted">
                                · {conversation.listing.title}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>

                      {conversation?.type === 'DIRECT' && otherParticipant?.userId && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartCall('AUDIO')}
                            className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink"
                            title={`Audio call ${otherName}`}
                            aria-label={`Audio call ${otherName}`}
                          >
                            <Phone size={17} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartCall('VIDEO')}
                            className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink"
                            title={`Video call ${otherName}`}
                            aria-label={`Video call ${otherName}`}
                          >
                            <Video size={17} />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleToggleMute()}
                        disabled={muteBusy}
                        className={`rounded-full p-2 transition-colors hover:bg-hover disabled:opacity-50 ${
                          conversation?.muted ? 'text-amber-600 dark:text-amber-400' : 'text-muted hover:text-ink'
                        }`}
                        title={
                          conversation?.muted
                            ? 'Unmute conversation notifications'
                            : 'Mute conversation notifications'
                        }
                        aria-label={
                          conversation?.muted
                            ? 'Unmute conversation notifications'
                            : 'Mute conversation notifications'
                        }
                        aria-pressed={Boolean(conversation?.muted)}
                      >
                        {conversation?.muted ? <BellOff size={17} /> : <Bell size={17} />}
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleSound}
                        className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink"
                        title={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
                        aria-label={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
                        aria-pressed={!soundEnabled}
                      >
                        {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(true)}
                        className="rounded-full p-2 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        title="Delete conversation"
                        aria-label="Delete conversation"
                      >
                        <Trash2 size={17} />
                      </button>
                    </>
                  )}
                </div>

                {conversation?.listing && (
                  <button
                    type="button"
                    onClick={() => navigate(`/marketplace/${conversation.listing?.id}`)}
                    className="flex shrink-0 items-center gap-3 border-b border-line bg-subtle/60 px-4 py-2.5 text-left transition-colors hover:bg-hover"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface text-muted">
                      {conversation.listing.image ? (
                        <img
                          src={conversation.listing.image}
                          alt={conversation.listing.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Store size={18} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {conversation.listing.title}
                      </span>
                      <span className="block text-xs font-medium text-brand">
                        {formatPrice(
                          Number(conversation.listing.price),
                          conversation.listing.currency,
                        )}
                        {' · '}
                        {conversation.listing.status === 'SOLD'
                          ? 'Sold'
                          : conversation.listing.status === 'HIDDEN'
                            ? 'Hidden'
                            : 'Available'}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-muted">View listing</span>
                  </button>
                )}

                {/* Messages */}
                <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5 custom-scrollbar">
                  {messagesLoading ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
                      <Loader2 size={17} className="animate-spin" />
                      Loading messages...
                    </div>
                  ) : (
                    <>
                      {hasMoreMessages && (
                        <div className="mb-4 text-center">
                          <button
                            type="button"
                            disabled={loadingOlder}
                            onClick={() => void handleLoadOlder()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-hover disabled:opacity-50"
                          >
                            {loadingOlder && <Loader2 size={13} className="animate-spin" />}
                            Load older messages
                          </button>
                        </div>
                      )}

                      {messages.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                            <MessageCircle size={22} />
                          </div>
                          <p className="text-sm font-semibold text-ink">
                            Say hello to {otherName}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            Send a message to start the conversation.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {messages.map((message) => {
                            const isOwn = message.sender?.userId === currentUserId;
                            return (
                              <div
                                key={message.id}
                                className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                                    isOwn
                                      ? 'rounded-br-md bg-[var(--brand)] text-white dark:text-slate-950'
                                      : 'rounded-bl-md border border-line bg-surface text-ink'
                                  }`}
                                >
                                  {message.attachmentUrl && (
                                    <div className={message.content ? 'mb-1.5' : ''}>
                                      {renderAttachment(message)}
                                    </div>
                                  )}
                                  {message.content && (
                                    <p className="whitespace-pre-wrap break-words leading-[1.5]">
                                      {message.content}
                                    </p>
                                  )}
                                  <span
                                    className={`mt-1 flex items-center justify-end gap-1 text-[10px] leading-none ${
                                      isOwn
                                        ? 'text-white/70 dark:text-slate-900/60'
                                        : 'text-muted'
                                    }`}
                                  >
                                    {formatMessageTime(message.createdAt)}
                                    {isOwn && (
                                      <span
                                        className={`inline-flex items-center gap-0.5 font-medium ${
                                          message.isRead
                                            ? 'text-white/90 dark:text-slate-900/80'
                                            : 'text-white/60 dark:text-slate-900/50'
                                        }`}
                                      >
                                        {message.isRead ? (
                                          <CheckCheck size={11} />
                                        ) : (
                                          <Check size={11} />
                                        )}
                                        {message.isRead ? 'Seen' : 'Sent'}
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                          <div ref={messagesEndRef} />
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Composer */}
                <form
                  onSubmit={(event) => void handleSend(event)}
                  className="shrink-0 border-t border-line bg-surface px-3 py-3 sm:px-4"
                >
                  {attachment && (
                    <div className="mb-2 flex items-center gap-2 rounded-xl border border-line bg-subtle px-3 py-2">
                      <Paperclip size={14} className="shrink-0 text-muted" />
                      <span className="min-w-0 flex-1 truncate text-xs text-ink">
                        {attachment.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachment(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="rounded-full p-1 text-muted transition-colors hover:bg-hover hover:text-ink"
                        aria-label="Remove attachment"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,audio/*,video/*"
                      onChange={handleAttachmentChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={sending}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-50"
                      title="Attach file"
                      aria-label="Attach image, audio, or video"
                    >
                      <Paperclip size={19} />
                    </button>

                    <textarea
                      value={composerText}
                      onChange={(event) => setComposerText(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault();
                          void handleSend();
                        }
                      }}
                      rows={1}
                      maxLength={4000}
                      placeholder={`Message ${otherName}...`}
                      aria-label="Message"
                      className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-line bg-subtle px-3.5 py-2 text-sm leading-[1.5] text-ink placeholder:text-muted focus:border-[var(--brand)] focus:bg-surface focus:outline-none"
                    />

                    <button
                      type="submit"
                      disabled={sending || (!composerText.trim() && !attachment)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-45 dark:text-slate-950"
                      title="Send message"
                      aria-label="Send message"
                    >
                      {sending ? (
                        <Loader2 size={17} className="animate-spin" />
                      ) : (
                        <Send size={17} />
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </section>
      </div>

      <BottomNav />

      {newChatOpen && (
        <NewChatModal
          onClose={() => setNewChatOpen(false)}
          onOpenConversation={handleOpenConversation}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete conversation?"
        message="This will permanently delete the conversation and all messages for both participants."
        confirmLabel="Delete conversation"
        loading={deleting}
        onConfirm={() => void handleDeleteConversation()}
        onCancel={() => !deleting && setConfirmDeleteOpen(false)}
      />
    </main>
  );
};

export default Chat;
