import type { NotificationItem } from '../types/notification';

export const getNotificationText = (item: NotificationItem): string => {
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

export const getNotificationTarget = (item: NotificationItem): string => {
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
