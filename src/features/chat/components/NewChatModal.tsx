import { useEffect, useMemo, useState } from 'react';
import { Loader2, MessageCircle, Search, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAppContext } from '../../../app/appContext';
import { friendService } from '../../friends';
import { chatService } from '../api/chatService';
import type { FriendResponse } from '../../friends';
import type { ChatConversation } from '../types/chat';
import Avatar from '../../../components/ui/Avatar';
import VerifiedBadge from '../../../components/ui/VerifiedBadge';
import { getApiErrorMessage } from '../../../lib/apiError';
import { getDisplayName, getHandle } from '../../../lib/format';

interface NewChatModalProps {
  onClose: () => void;
  onOpenConversation: (conversation: ChatConversation) => void;
}

const mergeUsers = (friends: FriendResponse[], suggestions: FriendResponse[]): FriendResponse[] => {
  const map = new Map<number, FriendResponse>();
  [...friends, ...suggestions].forEach((user) => {
    if (!map.has(user.userId)) map.set(user.userId, user);
  });
  return Array.from(map.values());
};

const NewChatModal = ({ onClose, onOpenConversation }: NewChatModalProps) => {
  const { userProfile } = useAppContext();
  const [friends, setFriends] = useState<FriendResponse[]>([]);
  const [suggestions, setSuggestions] = useState<FriendResponse[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<number | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    const userId = userProfile?.id;
    if (!userId) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    Promise.all([friendService.getFriends(userId), friendService.getSuggestions()])
      .then(([friendList, suggestionList]) => {
        if (!active) return;
        setFriends(friendList);
        setSuggestions(suggestionList);
      })
      .catch((error) => {
        if (!active) return;
        console.error('Failed to load people for chat:', error);
        toast.error(getApiErrorMessage(error, 'Failed to load people.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userProfile?.id]);

  const allUsers = useMemo(() => mergeUsers(friends, suggestions), [friends, suggestions]);
  const friendIds = useMemo(() => new Set(friends.map((friend) => friend.userId)), [friends]);
  const normalizedQuery = query.trim().toLowerCase();

  const filteredUsers = useMemo(
    () =>
      allUsers.filter((user) => {
        if (!normalizedQuery) return true;
        const name = getDisplayName(user).toLowerCase();
        const nickname = (user.nickname ?? '').toLowerCase();
        return name.includes(normalizedQuery) || nickname.includes(normalizedQuery);
      }),
    [allUsers, normalizedQuery],
  );

  const handleStartChat = async (userId: number) => {
    if (startingId !== null) return;
    setStartingId(userId);
    try {
      const response = await chatService.openConversation({ recipientId: userId });
      if (response.success && response.data) {
        onOpenConversation(response.data);
        onClose();
      } else {
        toast.error(response.message || 'Failed to start conversation.');
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to start conversation.'));
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--overlay)] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-chat-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3.5">
          <h2 id="new-chat-title" className="flex items-center gap-2 text-base font-semibold text-ink">
            <MessageCircle size={18} className="text-brand" />
            New chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink"
            aria-label="Close new chat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="shrink-0 border-b border-line px-4 py-3">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people..."
              aria-label="Search people"
              autoFocus
              className="h-10 w-full rounded-full border border-transparent bg-subtle pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-line focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2 custom-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
              <Loader2 size={17} className="animate-spin" />
              Loading people...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">No people found</p>
              <p className="mt-1 text-xs text-muted">
                {normalizedQuery ? 'Try a different name or nickname.' : 'Invite people to khsocial to start chatting.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filteredUsers.map((user) => {
                const displayName = getDisplayName(user);
                const handle = getHandle(user);
                const isStarting = startingId === user.userId;
                return (
                  <li key={user.userId}>
                    <button
                      type="button"
                      disabled={startingId !== null}
                      onClick={() => void handleStartChat(user.userId)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-hover disabled:opacity-60"
                    >
                      <Avatar src={user.profile} name={displayName} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                          <span className="truncate">{displayName}</span>
                          {user.verified && <VerifiedBadge size="xs" />}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {handle ?? (friendIds.has(user.userId) ? 'Friend' : 'khsocial member')}
                        </span>
                      </span>
                      {isStarting ? (
                        <Loader2 size={16} className="animate-spin text-muted" />
                      ) : (
                        <MessageCircle size={17} className="text-muted" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default NewChatModal;
