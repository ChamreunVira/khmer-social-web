import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Phone, Search, Video, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAppContext } from '../../../app/appContext';
import { useCallContext } from '../context/callContext';
import { friendService } from '../../friends';
import type { FriendResponse } from '../../friends';
import type { CallMediaType } from '../types/call';
import Avatar from '../../../components/ui/Avatar';
import VerifiedBadge from '../../../components/ui/VerifiedBadge';
import { getApiErrorMessage } from '../../../lib/apiError';
import { getDisplayName } from '../../../lib/format';

interface NewGroupCallModalProps {
  onClose: () => void;
}

const NewGroupCallModal = ({ onClose }: NewGroupCallModalProps) => {
  const { userProfile } = useAppContext();
  const { startGroupCall } = useCallContext();
  const [friends, setFriends] = useState<FriendResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [callType, setCallType] = useState<CallMediaType>('VIDEO');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, submitting]);

  useEffect(() => {
    const userId = userProfile?.id;
    if (!userId) return;
    let active = true;
    friendService
      .getFriends(userId)
      .then((list) => {
        if (active) setFriends(list);
      })
      .catch((error) => {
        if (!active) return;
        toast.error(getApiErrorMessage(error, 'Failed to load friends.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userProfile?.id]);

  const filteredFriends = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return friends.filter((friend) => {
      if (!normalized) return true;
      const name = getDisplayName(friend).toLowerCase();
      const nickname = (friend.nickname ?? '').toLowerCase();
      return name.includes(normalized) || nickname.includes(normalized);
    });
  }, [friends, query]);

  const toggleFriend = (userId: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error('Please enter a call title.');
      return;
    }
    if (selectedIds.size === 0) {
      toast.error('Select at least one friend to invite.');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      await startGroupCall({
        title: trimmedTitle,
        callType,
        participantIds: Array.from(selectedIds),
      });
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[var(--overlay)] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-group-call-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-line bg-surface text-ink sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
          <h2
            id="new-group-call-title"
            className="flex items-center gap-2 text-base font-semibold text-ink"
          >
            <Video size={18} className="text-brand" />
            New group call
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full p-2 text-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-50"
            aria-label="Close new group call dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 border-b border-line p-4">
          <div>
            <label htmlFor="group-call-title" className="mb-1.5 block text-xs font-semibold text-ink">
              Call title
            </label>
            <input
              id="group-call-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              placeholder="e.g. Weekend study group"
              className="h-10 w-full rounded-xl border border-line bg-subtle px-3 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink">Call type</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCallType('VIDEO')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  callType === 'VIDEO'
                    ? 'border-[var(--brand)] bg-brand-soft text-brand'
                    : 'border-line bg-surface text-muted hover:bg-hover hover:text-ink'
                }`}
                aria-pressed={callType === 'VIDEO'}
              >
                <Video size={16} />
                Video
              </button>
              <button
                type="button"
                onClick={() => setCallType('AUDIO')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                  callType === 'AUDIO'
                    ? 'border-[var(--brand)] bg-brand-soft text-brand'
                    : 'border-line bg-surface text-muted hover:bg-hover hover:text-ink'
                }`}
                aria-pressed={callType === 'AUDIO'}
              >
                <Phone size={16} />
                Audio
              </button>
            </div>
          </div>
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search friends"
              className="h-10 w-full rounded-xl border border-line bg-subtle pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
              <Loader2 size={17} className="animate-spin" />
              Loading friends...
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted">
              Add friends first to start a group call.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {filteredFriends.map((friend) => {
                const selected = selectedIds.has(friend.userId);
                const name = getDisplayName(friend);
                return (
                  <li key={friend.userId}>
                    <button
                      type="button"
                      onClick={() => toggleFriend(friend.userId)}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                        selected ? 'bg-brand-soft/70' : 'hover:bg-hover/70'
                      }`}
                      aria-pressed={selected}
                    >
                      <Avatar src={friend.profile} name={name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 truncate text-sm font-semibold text-ink">
                          <span className="truncate">{name}</span>
                          {friend.verified && <VerifiedBadge size="xs" />}
                        </span>
                        {friend.nickname && (
                          <span className="block truncate text-xs text-muted">
                            {friend.nickname}
                          </span>
                        )}
                      </span>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-[var(--brand)] bg-[var(--brand)] text-white dark:text-slate-950'
                            : 'border-line text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        <Check size={14} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={submitting || selectedIds.size === 0 || !title.trim()}
            className="btn w-full gap-2 text-sm"
          >
            {submitting ? (
              <Loader2 size={15} className="animate-spin" />
            ) : callType === 'VIDEO' ? (
              <Video size={16} />
            ) : (
              <Phone size={16} />
            )}
            Start call{selectedIds.size > 0 ? ` (${selectedIds.size + 1})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NewGroupCallModal;
