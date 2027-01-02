import type { NotificationItem } from '../types/notification';
import { getPostPath, getProfilePath } from '../../../lib/routes';

export const getNotificationText = (item: NotificationItem): string => {
  switch (item.type) {
    case 'FRIEND_POST':
      return 'published a new post';
    case 'FRIEND_SHARE':
      return 'shared a post';
    case 'POST_LIKE':
      return 'liked your post';
    case 'POST_COMMENT':
      return 'commented on your post';
    case 'COMMENT_REPLY':
      return 'replied to your comment';
    case 'MENTION':
      return 'mentioned you in a comment';
    case 'POST_SHARE':
      return 'shared your post';
    case 'FRIEND_REQUEST':
      return 'sent you a friend request';
    case 'FRIEND_ACCEPTED':
      return 'accepted your friend request';
    case 'CHAT_MESSAGE':
      return 'sent you a message';
    default:
      return 'interacted with you';
  }
};

const asNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

export const getNotificationPostId = (item: NotificationItem): number | null => {
  const fromData = asNumber(item.data?.postId);
  if (fromData !== null) return fromData;
  if (
    item.type === 'FRIEND_POST' ||
    item.type === 'FRIEND_SHARE' ||
    item.type === 'POST_LIKE' ||
    item.type === 'POST_COMMENT' ||
    item.type === 'COMMENT_REPLY' ||
    item.type === 'MENTION' ||
    item.type === 'POST_SHARE'
  ) {
    return item.referenceId;
  }
  return null;
};

export const getNotificationTarget = (item: NotificationItem): string => {
  const actorProfile = getProfilePath(item.actor?.nickname) ?? '/';
  const postId = getNotificationPostId(item);

  switch (item.type) {
    case 'FRIEND_POST':
    case 'FRIEND_SHARE':
    case 'POST_LIKE':
    case 'POST_COMMENT':
    case 'COMMENT_REPLY':
    case 'MENTION':
    case 'POST_SHARE':
      return postId ? getPostPath(postId) : actorProfile;
    case 'FRIEND_REQUEST':
      return actorProfile;
    case 'FRIEND_ACCEPTED':
      return actorProfile;
    case 'CHAT_MESSAGE': {
      const conversationId = asNumber(item.data?.conversationId) ?? item.referenceId;
      return conversationId ? `/messages/${conversationId}` : '/messages';
    }
    default:
      return '/';
  }
};

export const getNotificationMessage = (item: NotificationItem, actorName: string): string => {
  const body = item.body?.trim();
  if (body) return body;
  const title = item.title?.trim();
  if (title) return title;
  return `${actorName} ${getNotificationText(item)}`;
};
