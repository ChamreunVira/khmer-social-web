import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { useCallContext } from '../context/callContext';
import Avatar from '../../../components/ui/Avatar';
import VerifiedBadge from '../../../components/ui/VerifiedBadge';
import { getDisplayName } from '../../../lib/format';

const IncomingCallModal = () => {
  const { incomingCalls, acceptIncoming, rejectIncoming } = useCallContext();
  const [busyAction, setBusyAction] = useState<'accept' | 'reject' | null>(null);

  useEffect(() => {
    if (!incomingCalls.length) {
      setBusyAction(null);
    }
  }, [incomingCalls.length]);

  if (incomingCalls.length === 0) return null;

  const current = incomingCalls[0];
  const call = current.call;
  const inviter = current.invitation.inviter ?? call.host;
  const callerName = getDisplayName(inviter);
  const isVideo = call.callType === 'VIDEO';

  const handleAction = async (action: 'accept' | 'reject') => {
    if (busyAction) return;
    setBusyAction(action);
    try {
      if (action === 'accept') {
        await acceptIncoming(call.id);
      } else {
        await rejectIncoming(call.id);
      }
    } finally {
      setBusyAction(null);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[var(--overlay)] p-3 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-call-title"
    >
      <div className="card w-full max-w-sm overflow-hidden p-5 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <Avatar src={inviter?.profile} name={callerName} size="xl" />
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-brand text-white dark:text-slate-950">
              {isVideo ? <Video size={15} /> : <Phone size={15} />}
            </span>
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-brand">
            Incoming {isVideo ? 'video' : 'audio'} call
            {call.type === 'GROUP' ? ' · Group' : ''}
          </p>
          <h2
            id="incoming-call-title"
            className="mt-1 flex items-center justify-center gap-1.5 text-lg font-bold text-ink"
          >
            <span className="truncate">{call.title || callerName}</span>
            {inviter?.verified && <VerifiedBadge size="xs" />}
          </h2>
          {call.title && (
            <p className="mt-0.5 text-sm text-muted">from {callerName}</p>
          )}
          {incomingCalls.length > 1 && (
            <p className="mt-1 text-xs text-muted">
              +{incomingCalls.length - 1} more waiting
            </p>
          )}
          <div className="mt-6 grid w-full grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void handleAction('reject')}
              disabled={busyAction !== null}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
            >
              <PhoneOff size={17} />
              Decline
            </button>
            <button
              type="button"
              onClick={() => void handleAction('accept')}
              disabled={busyAction !== null}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              {isVideo ? <Video size={17} /> : <Phone size={17} />}
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default IncomingCallModal;
