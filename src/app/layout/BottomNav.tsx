import { Bookmark, Briefcase, Home, MessageCircle, Store, User } from 'lucide-react';
import type { ComponentType } from 'react';
import { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppContextProvider } from '../appContext';
import { useChatContext } from '../../features/chat';
import Avatar from '../../components/ui/Avatar';
import { getDisplayName } from '../../lib/format';
import { getProfilePath } from '../../lib/routes';

type Item = {
  icon?: ComponentType<{ size?: number; strokeWidth?: number; fill?: string; className?: string }>;
  title: string;
  path: string;
  badge?: number | string;
  isProfile?: boolean;
};

const BottomNav = () => {
  const location = useLocation();
  const context = useContext(AppContextProvider);
  const userProfile = context?.userProfile ?? null;
  const savedCount = context?.savedPostIds?.length ?? 0;
  const profilePath = getProfilePath(userProfile?.nickname) ?? '/profile/edit';
  const displayName = userProfile ? getDisplayName(userProfile) : 'Profile';
  const { unreadCount: chatUnreadCount } = useChatContext();

  const items: Item[] = [
    { icon: Home, title: 'Home', path: '/' },
    { icon: Briefcase, title: 'Jobs', path: '/jobs' },
    { icon: Store, title: 'Market', path: '/marketplace' },
    {
      icon: MessageCircle,
      title: 'Chats',
      path: '/chats',
      badge: chatUnreadCount > 0 ? (chatUnreadCount > 99 ? '99+' : chatUnreadCount) : undefined,
    },
    {
      icon: Bookmark,
      title: 'Saved',
      path: '/saved',
      badge: savedCount > 0 ? savedCount : undefined,
    },
    { icon: User, title: 'Profile', path: profilePath, isProfile: true },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto grid max-w-lg grid-cols-6">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(`${item.path}/`));
          return (
            <Link
              key={item.title}
              to={item.path}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 text-[11px] leading-none transition-colors ${
                isActive ? 'font-semibold text-brand' : 'text-muted hover:text-ink'
              }`}
            >
              {item.isProfile ? (
                userProfile ? (
                  <Avatar
                    src={userProfile.profile}
                    name={displayName}
                    size="xs"
                    className={
                      isActive ? 'ring-2 ring-brand ring-offset-2 ring-offset-surface' : ''
                    }
                  />
                ) : (
                  <User size={21} strokeWidth={isActive ? 2.4 : 2} fill={isActive ? 'currentColor' : 'none'} />
                )
              ) : (
                Icon && <Icon size={21} strokeWidth={isActive ? 2.4 : 2} fill={isActive ? 'currentColor' : 'none'} />
              )}
              <span className="max-w-full truncate">{item.title}</span>
              {item.badge !== undefined && (
                <span className="absolute left-1/2 top-1 ml-2.5 min-w-4 rounded-full bg-brand-soft px-1 text-center text-[10px] font-semibold leading-4 text-brand">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
