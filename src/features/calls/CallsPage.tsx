import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Loader2,
  Phone,
  PhoneCall,
  PhoneMissed,
  Plus,
  Users,
  Video,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../../app/layout/Navbar';
import BottomNav from '../../app/layout/BottomNav';
import Avatar from '../../components/ui/Avatar';
import VerifiedBadge from '../../components/ui/VerifiedBadge';
import NewGroupCallModal from './components/NewGroupCallModal';
import { useAppContext } from '../../app/appContext';
import { useCallContext } from './context/callContext';
import { callService } from './api/callService';
import type { CallHistoryItem, CallHistoryPage } from './types/call';
import { getApiErrorMessage } from '../../lib/apiError';
import { formatPostTime, getDisplayName } from '../../lib/format';
import { useSeo } from '../../lib/seo';

const PAGE_SIZE = 20;

const formatDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
};

const outcomeLabel = (outcome: CallHistoryItem['outcome']): string => {
  switch (outcome) {
    case 'COMPLETED':
      return 'Completed';
    case 'MISSED':
      return 'Missed';
    case 'REJECTED':
      return 'Declined';
    case 'CANCELLED':
      return 'Cancelled';
    case 'LEFT':
      return 'Left';
    case 'REMOVED':
      return 'Removed';
    default:
      return 'Ended';
  }
};

const CallsPage = () => {
  const { userProfile } = useAppContext();
  const { startDirectCall } = useCallContext();
  const currentUserId = userProfile?.id;

  const [history, setHistory] = useState<CallHistoryItem[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [callingKey, setCallingKey] = useState<string | null>(null);

  useSeo({
    title: 'Calls',
    description: 'Call history and group calls on khsocial.',
    path: '/calls',
    noindex: true,
  });

  const loadPage = useCallback(async (pageNumber: number, append: boolean) => {
    try {
      const response = await callService.getHistory(pageNumber, PAGE_SIZE);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Failed to load call history.');
      }
      const result: CallHistoryPage = response.data;
      const content = result.content ?? [];
      setHistory((prev) => (append ? [...prev, ...content] : content));
      setPage(result.page);
      setHasMore(result.hasNext);
      setError(null);
    } catch (loadError) {
      const message = getApiErrorMessage(loadError, 'Failed to load call history.');
      setError(message);
      if (append) {
        toast.error(message);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadPage(0, false).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadPage]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      await loadPage(page + 1, true);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCallBack = async (item: CallHistoryItem) => {
    if (item.type !== 'DIRECT' || callingKey) return;
    const other = item.participants.find((participant) => participant.userId !== currentUserId);
    if (!other?.userId) return;
    setCallingKey(`history-${item.id}`);
    try {
      await startDirectCall(other.userId, item.callType);
    } catch {
      // Error toast shown by CallContext.
    } finally {
      setCallingKey(null);
    }
  };

  return (
    <main className="min-h-[100dvh] bg-page pb-20 md:pb-0">
      <Navbar />
      <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-7">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/chats"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:bg-hover hover:text-ink"
              aria-label="Back to chats"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-ink">
                <PhoneCall size={21} className="text-brand" />
                Calls
              </h1>
              <p className="text-xs text-muted">
                Recent audio and video calls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGroupModalOpen(true)}
            className="btn gap-1.5 text-sm"
          >
            <Plus size={16} />
            New group call
          </button>
        </div>

        <div className="card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
              <Loader2 size={17} className="animate-spin" />
              Loading call history...
            </div>
          ) : error && history.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-muted">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadPage(0, false).finally(() => setLoading(false));
                }}
                className="btn-secondary mt-4 text-xs"
              >
                Try again
              </button>
            </div>
          ) : history.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-muted">
                <Phone size={22} />
              </div>
              <p className="text-sm font-semibold text-ink">No calls yet</p>
              <p className="mt-1 text-xs text-muted">
                Start an audio or video call from a chat or a friend&apos;s profile.
              </p>
              <button
                type="button"
                onClick={() => setGroupModalOpen(true)}
                className="btn mt-4 gap-1.5 text-xs"
              >
                <Users size={15} />
                Start a group call
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {history.map((item) => {
                const other =
                  item.type === 'DIRECT'
                    ? item.participants.find(
                        (participant) => participant.userId !== currentUserId,
                      ) ?? item.host
                    : null;
                const name =
                  item.type === 'GROUP'
                    ? item.title || 'Group call'
                    : getDisplayName(other ?? item.host);
                const missed = item.outcome === 'MISSED' || item.outcome === 'REJECTED';
                const outcomeTone = missed
                  ? 'text-rose-600 dark:text-rose-400'
                  : item.outcome === 'COMPLETED'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-muted';
                return (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3.5">
                    <span className="relative shrink-0">
                      <Avatar
                        src={other?.profile}
                        name={name}
                        size="md"
                      />
                      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-surface text-muted ring-1 ring-line">
                        {item.callType === 'VIDEO' ? <Video size={11} /> : <Phone size={11} />}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate text-sm font-semibold text-ink">
                        <span className="truncate">{name}</span>
                        {other?.verified && <VerifiedBadge size="xs" />}
                        {item.type === 'GROUP' && (
                          <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                            Group
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted">
                        <span className={`inline-flex items-center gap-1 font-medium ${outcomeTone}`}>
                          {missed ? <PhoneMissed size={12} /> : <PhoneCall size={12} />}
                          {outcomeLabel(item.outcome)}
                        </span>
                        {item.joined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={11} />
                              {formatDuration(item.durationSeconds)}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span title={new Date(item.createdAt).toLocaleString()}>
                          {formatPostTime(item.createdAt)}
                        </span>
                      </p>
                    </div>
                    {item.type === 'DIRECT' && other?.userId && (
                      <button
                        type="button"
                        onClick={() => void handleCallBack(item)}
                        disabled={callingKey !== null}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft-hover disabled:opacity-50"
                        title={`Call ${name} back`}
                        aria-label={`Call ${name} back`}
                      >
                        {callingKey === `history-${item.id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : item.callType === 'VIDEO' ? (
                          <Video size={15} />
                        ) : (
                          <Phone size={15} />
                        )}
                        <span className="hidden sm:inline">Call back</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {hasMore && (
            <div className="border-t border-line p-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-50"
              >
                {loadingMore && <Loader2 size={13} className="animate-spin" />}
                Load more
              </button>
            </div>
          )}
        </div>
      </div>

      <BottomNav />
      {groupModalOpen && <NewGroupCallModal onClose={() => setGroupModalOpen(false)} />}
    </main>
  );
};

export default CallsPage;
