import Avatar from '../../../components/ui/Avatar';
import VerifiedBadge from '../../../components/ui/VerifiedBadge';

interface NotificationToastProps {
  actorName: string;
  actorAvatar?: string | null;
  verified?: boolean;
  title: string;
  body?: string | null;
}

const NotificationToast = ({
  actorName,
  actorAvatar,
  verified = false,
  title,
  body,
}: NotificationToastProps) => {
  return (
    <div className="flex w-full items-start gap-3">
      <Avatar src={actorAvatar} name={actorName} size="md" className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-sm font-semibold leading-snug text-ink">
          <span className="truncate">{title}</span>
          {verified && <VerifiedBadge size="xs" />}
        </p>
        {body && (
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-secondary">
            {body}
          </p>
        )}
      </div>
    </div>
  );
};

export default NotificationToast;
