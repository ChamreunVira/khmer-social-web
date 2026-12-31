import { useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2, UserCheck, UserPlus, FileText } from 'lucide-react';
import { AppContextProvider } from '../context/appContext';
import { useClickOutside } from '../hooks/useClickOutside';
import { useNotifications } from '../hooks/useNotifications';
import type { NotificationItem } from '../types/notification';
import Avatar from './Avatar';
import VerifiedBadge from './VerifiedBadge';
import { formatPostTime, getDisplayName } from '../lib/format';

interface NotificationBellProps {
  variant?: 'sidebar' | 'header';
  label?: string;
}

const getNotificationText = (item: NotificationItem): string => {
  switch (item.type) {
    case 'FRIEND_POST':
      return 'published a new post';
    case 'FRIEND_REQUEST':
      return 'sent you a friend request';
    case 'FRIEND_ACCEPTED':
      return 'accepted your friend request';
    default:
      return 'interacted with you';
  }
};

const getNotificationIcon = (item: NotificationItem) => {
  switch (item.type) {
    case 'FRIEND_POST':
      return <FileText size={11} className="text-white" />;
    case 'FRIEND_REQUEST':
      return <UserPlus size={11} className="text-white" />;
    case 'FRIEND_ACCEPTED':
      return <UserCheck size={11} className="text-white" />;
  }
};

const getNotificationTarget = (item: NotificationItem): string => {
  const actorNickname = item.actor?.nickname?.replace(/^@/, '');
  const actorProfile = actorNickname ? `/${actorNickname}` : '/';

  switch (item.type) {
    case 'FRIEND_POST':
      return item.referenceId ? `/posts/${item.referenceId}` : '/';
    case 'FRIEND_REQUEST':
      return actorProfile;
    case 'FRIEND_ACCEPTED':
      return actorProfile;
    default:
      return '/';
  }
};

const NotificationBell = ({ variant = 'sidebar', label = 'Notifications' }: NotificationBellProps) => {
  const context = useContext(AppContextProvider);
  const isLoggedIn = context?.isLoggedIn ?? false;
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null!);
  useClickOutside(containerRef, () => setOpen(false));

  const {
    notifications,
    unreadCount,
    loading,
    loaded,
    hasMore,
    handledRequestIds,
    busyRequestId,
    refresh,
    loadMore,
    markAsRead,
    markAllAsRead,
    respondToFriendRequest,
  } = useNotifications(isLoggedIn);

  if (!isLoggedIn) return null;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void refresh();
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    await markAsRead(item);
    setOpen(false);
    navigate(getNotificationTarget(item));
  };

  const isHeader = variant === 'header';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        title={label}
        aria-label={unreadCount > 0 ? `${label} (${unreadCount} unread)` : label}
        aria-haspopup="true"
        aria-expanded={open}
        className={
          isHeader
            ? 'relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-hover'
            : `relative flex h-[52px] w-[52px] items-center justify-center gap-3.5 rounded-full text-[18px] leading-tight transition-colors desk:w-fit desk:justify-start desk:px-4 ${
                open ? 'bg-subtle font-bold text-ink' : 'font-normal text-ink hover:bg-hover'
              }`
        }
      >
        <span className="relative inline-flex shrink-0 items-center justify-center">
          <Bell
            size={isHeader ? 20 : 24}
            strokeWidth={open ? 2 : 1.75}
            fill={open && !isHeader ? 'currentColor' : 'none'}
          />
          {unreadCount > 0 && (
            <span
              className="absolute -right-1.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums"
              aria-hidden="true"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </span>
        {!isHeader && <span className="sidebar-desktop-inline">{label}</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={`z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-sm ${
            isHeader
              ? 'fixed inset-x-3 top-[60px] max-h-[75dvh] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px]'
              : 'fixed inset-x-3 top-16 max-h-[75dvh] md:absolute md:inset-x-auto md:left-0 md:top-full md:mt-2 md:w-[380px]'
          } flex flex-col`}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
            <h3 className="text-[15px] font-semibold text-ink">Notifications</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-brand transition-colors hover:bg-brand-soft"
              >
                <CheckCheck size={14} />
                Mark all read
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
            {loading && !loaded ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
                <Loader2 size={18} className="animate-spin" />
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-muted">
                  <Bell size={18} />
                </div>
                <p className="text-sm font-semibold text-ink">No notifications yet</p>
                <p className="mt-1 text-xs text-muted">
                  New posts from friends and friend requests will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {notifications.map((item) => {
                  const displayName = getDisplayName(item.actor);
                  const requestId = item.referenceId;
                  const handledState = requestId ? handledRequestIds[requestId] : undefined;
                  const isBusy = Boolean(requestId && busyRequestId === requestId);

                  return (
                    <li
                      key={item.id}
                      className={`px-4 py-3 transition-colors ${
                        item.isRead ? 'bg-surface hover:bg-hover/60' : 'bg-brand-soft/60 hover:bg-brand-soft'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => void handleItemClick(item)}
                          className="relative shrink-0 rounded-full"
                          aria-label={`Open notification from ${displayName}`}
                        >
                          <Avatar src={item.actor?.profile} name={displayName} size="md" />
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand)] ring-2 ring-[var(--bg-surface)]">
                            {getNotificationIcon(item)}
                          </span>
                        </button>

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => void handleItemClick(item)}
                            className="block w-full text-left leading-[1.5]"
                          >
                            <span className="text-[14px] text-ink">
                              <span className="font-semibold">{displayName}</span>
                              {item.actor?.verified && (
                                <VerifiedBadge size="xs" className="ml-1 inline-flex" />
                              )}{' '}
                              <span>{getNotificationText(item)}</span>
                            </span>
                            <span className="mt-0.5 block text-xs text-muted">
                              {formatPostTime(item.createdAt)}
                            </span>
                          </button>

                          {item.type === 'FRIEND_REQUEST' && requestId && (
                            <div className="mt-2 flex items-center gap-2">
                              {handledState ? (
                                <span className="text-xs font-medium text-muted">
                                  {handledState === 'accepted'
                                    ? 'Friend request accepted'
                                    : 'Friend request declined'}
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void respondToFriendRequest(item, 'accept')}
                                    className="inline-flex h-8 items-center justify-center rounded-full bg-[var(--brand)] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50 dark:text-slate-950"
                                  >
                                    {isBusy ? '...' : 'Accept'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void respondToFriendRequest(item, 'reject')}
                                    className="inline-flex h-8 items-center justify-center rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-hover disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        {!item.isRead && (
                          <span
                            className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--brand)]"
                            aria-label="Unread"
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {hasMore && (
              <div className="border-t border-line p-2 text-center">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadMore()}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft disabled:opacity-50"
                >
                  {loading ? <Loader2 size={13} className="animate-spin" /> : null}
                  Load more
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
