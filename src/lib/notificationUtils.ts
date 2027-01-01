import type { NotificationItem } from '../types/notification';
import { getPostPath, getProfilePath } from './routes';

export const getNotificationText = (item: NotificationItem): string => {
  switch (item.type) {
    case 'FRIEND_POST':
      return 'published a new post';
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

export const getNotificationTarget = (item: NotificationItem): string => {
  const actorProfile = getProfilePath(item.actor?.nickname) ?? '/';

  switch (item.type) {
    case 'FRIEND_POST':
      return item.referenceId ? getPostPath(item.referenceId) : '/';
    case 'FRIEND_REQUEST':
      return actorProfile;
    case 'FRIEND_ACCEPTED':
      return actorProfile;
    case 'CHAT_MESSAGE':
      return item.referenceId ? `/chats/${item.referenceId}` : '/chats';
    default:
      return '/';
  }
};
