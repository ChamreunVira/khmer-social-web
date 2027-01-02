import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Navbar from '../../app/layout/Navbar';
import { notificationService } from './api/notificationService';
import type {
  NotificationPreference,
  NotificationType,
  PushPublicKeyInfo,
} from './types/notification';
import { getApiErrorMessage } from '../../lib/apiError';
import {
  disablePushNotifications,
  enablePushNotifications,
  fetchPushPublicKey,
  getPushPermission,
  hasActivePushRegistration,
  isIosDevice,
  isPushSupported,
  isStandaloneMode,
  type PushPermissionState,
} from './utils/push';
import { isFirebaseConfigured } from './utils/firebase';

const PREFERENCE_ROWS: Array<{
  type: NotificationType;
  label: string;
  description: string;
}> = [
  {
    type: 'FRIEND_POST',
    label: 'New posts from friends',
    description: 'When a friend publishes a new post.',
  },
  {
    type: 'POST_LIKE',
    label: 'Post likes',
    description: 'When someone likes one of your posts.',
  },
  {
    type: 'POST_COMMENT',
    label: 'Comments',
    description: 'When someone comments on your post.',
  },
  {
    type: 'COMMENT_REPLY',
    label: 'Comment replies',
    description: 'When someone replies to your comment.',
  },
  {
    type: 'MENTION',
    label: 'Mentions and tags',
    description: 'When someone mentions you in a comment.',
  },
  {
    type: 'FRIEND_REQUEST',
    label: 'Friend requests',
    description: 'When someone sends you a friend request.',
  },
  {
    type: 'FRIEND_ACCEPTED',
    label: 'Friend request accepted',
    description: 'When someone accepts your friend request.',
  },
  {
    type: 'CHAT_MESSAGE',
    label: 'Private messages',
    description: 'When someone sends you a direct or group message.',
  },
  {
    type: 'POST_SHARE',
    label: 'Post shares',
    description: 'When someone shares your post.',
  },
  {
    type: 'FRIEND_SHARE',
    label: 'Friend shares',
    description: 'When a friend shares a post.',
  },
];

interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}

const Toggle = ({ checked, onChange, label, disabled = false }: ToggleProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] disabled:cursor-not-allowed disabled:opacity-50 ${
      checked ? 'bg-[var(--brand)]' : 'border border-line bg-slate-200 dark:bg-slate-700'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0.5'
      }`}
    />
  </button>
);

const NotificationSettings = () => {
  const [preferences, setPreferences] = useState<NotificationPreference[]>([]);
  const [savedPreferences, setSavedPreferences] = useState<NotificationPreference[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [preferencesError, setPreferencesError] = useState<string | null>(null);

  const [supported] = useState<boolean>(() => isPushSupported());
  const [permission, setPermission] = useState<PushPermissionState>(() => getPushPermission());
  const [pushInfo, setPushInfo] = useState<PushPublicKeyInfo | null>(null);
  const [pushConfigError, setPushConfigError] = useState<string | null>(null);
  const [hasSubscription, setHasSubscription] = useState<boolean>(false);
  const [pushBusy, setPushBusy] = useState<boolean>(false);
  const [pushError, setPushError] = useState<string | null>(null);

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setPreferencesError(null);
    try {
      const response = await notificationService.getPreferences();
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Could not load notification preferences.');
      }
      const byType = new Map(response.data.map((item) => [item.notificationType, item]));
      const normalized: NotificationPreference[] = PREFERENCE_ROWS.map((row) => {
        const stored = byType.get(row.type);
        return {
          notificationType: row.type,
          inAppEnabled: stored ? stored.inAppEnabled : true,
          pushEnabled: stored ? stored.pushEnabled : true,
        };
      });
      setPreferences(normalized);
      setSavedPreferences(normalized);
    } catch (error: unknown) {
      const message = getApiErrorMessage(error, 'Could not load notification preferences.');
      setPreferencesError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshPushState = useCallback(async () => {
    if (!isPushSupported()) {
      setPermission('unsupported');
      setHasSubscription(false);
      return;
    }
    setPermission(getPushPermission());
    const active = await hasActivePushRegistration();
    setHasSubscription(active);
  }, []);

  useEffect(() => {
    void loadPreferences();
    void refreshPushState();

    let active = true;
    if (isPushSupported() && !isFirebaseConfigured()) {
      fetchPushPublicKey()
        .then((info) => {
          if (!active) return;
          setPushInfo(info);
          setPushConfigError(null);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setPushConfigError(getApiErrorMessage(error, 'Push notifications are unavailable right now.'));
        });
    }

    const handleFocus = () => {
      if (active) void refreshPushState();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadPreferences, refreshPushState]);

  const isDirty = useMemo(
    () => JSON.stringify(preferences) !== JSON.stringify(savedPreferences),
    [preferences, savedPreferences],
  );

  const updatePreference = (
    type: NotificationType,
    field: 'inAppEnabled' | 'pushEnabled',
    value: boolean,
  ) => {
    setPreferences((prev) =>
      prev.map((item) =>
        item.notificationType === type ? { ...item, [field]: value } : item,
      ),
    );
  };

  const handleSave = async () => {
    if (!isDirty || saving) return;
    setSaving(true);
    try {
      const response = await notificationService.updatePreferences(preferences);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'Could not save notification preferences.');
      }
      const byType = new Map(response.data.map((item) => [item.notificationType, item]));
      const normalized: NotificationPreference[] = PREFERENCE_ROWS.map((row) => {
        const stored = byType.get(row.type);
        return {
          notificationType: row.type,
          inAppEnabled: stored ? stored.inAppEnabled : true,
          pushEnabled: stored ? stored.pushEnabled : true,
        };
      });
      setPreferences(normalized);
      setSavedPreferences(normalized);
      toast.success('Notification preferences saved.');
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Could not save notification preferences.'));
    } finally {
      setSaving(false);
    }
  };

  const handleEnablePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    setPushError(null);
    try {
      await enablePushNotifications();
      await refreshPushState();
      toast.success('Notifications enabled on this device.');
    } catch (error: unknown) {
      const message = getApiErrorMessage(error, 'Could not enable push notifications.');
      setPushError(message);
      await refreshPushState();
      toast.error(message);
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    setPushError(null);
    try {
      await disablePushNotifications();
      await refreshPushState();
      toast.success('Notifications disabled on this device.');
    } catch (error: unknown) {
      const message = getApiErrorMessage(error, 'Could not disable push notifications.');
      setPushError(message);
      await refreshPushState();
      toast.error(message);
    } finally {
      setPushBusy(false);
    }
  };

  const pushConfigured = isFirebaseConfigured() || Boolean(pushInfo?.enabled && pushInfo.publicKey);
  const showIosHint = isIosDevice() && !isStandaloneMode();
  const showEnableButton = supported && permission !== 'denied' && !hasSubscription;
  const statusPill = !supported
    ? 'Unsupported'
    : permission === 'denied'
      ? 'Blocked'
      : hasSubscription
        ? 'Enabled on this device'
        : permission === 'granted'
          ? 'Permission granted'
          : 'Not enabled';

  return (
    <main className="min-h-screen w-full bg-page">
      <Navbar />
      <div className="mx-auto max-w-3xl px-4 py-6 pb-16 sm:px-6">
        <Link
          to="/profile/edit"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={15} />
          Back to settings
        </Link>

        <header className="mb-6">
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-ink">
            <Bell size={24} className="text-brand" />
            Notification settings
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Choose what you want to be notified about in the app and on your devices.
          </p>
        </header>

        {/* Browser / Push notifications */}
        <section className="card mb-6 p-5 sm:p-6" aria-labelledby="push-settings-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                <BellRing size={19} />
              </span>
              <div>
                <h2 id="push-settings-heading" className="text-base font-semibold text-ink">
                  Browser notifications
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  Get notified on this device even when khsocial is closed. Each browser or device can be
                  enabled separately.
                </p>
              </div>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                hasSubscription
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-subtle text-secondary'
              }`}
            >
              {hasSubscription && <Check size={12} />}
              {statusPill}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {showIosHint && (
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle p-3 text-sm text-secondary">
                <Smartphone size={16} className="mt-0.5 shrink-0 text-muted" />
                <p>
                  On iPhone or iPad, tap <span className="font-semibold text-ink">Share</span> →{' '}
                  <span className="font-semibold text-ink">Add to Home Screen</span>, then open khsocial from
                  your Home Screen to enable push notifications.
                </p>
              </div>
            )}

            {!supported && !showIosHint && (
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle p-3 text-sm text-secondary">
                <Smartphone size={16} className="mt-0.5 shrink-0 text-muted" />
                <p>
                  Push notifications aren&apos;t supported in this browser. In-app notifications in the bell
                  menu will still work.
                </p>
              </div>
            )}

            {supported && permission === 'denied' && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>
                  Notifications are blocked for this site. Allow notifications for khsocial in your browser
                  site settings, then come back and try again.
                </p>
              </div>
            )}

            {supported && pushConfigError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle p-3 text-sm text-muted">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>{pushConfigError}</p>
              </div>
            )}

            {supported && pushInfo && !pushConfigured && (
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-subtle p-3 text-sm text-muted">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>
                  Browser push notifications are not configured by the server yet. You can still use in-app
                  notifications.
                </p>
              </div>
            )}

            {pushError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>{pushError}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {showEnableButton && (
                <button
                  type="button"
                  onClick={() => void handleEnablePush()}
                  disabled={pushBusy || !pushConfigured}
                  className="btn inline-flex items-center gap-2 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pushBusy ? <Loader2 size={15} className="animate-spin" /> : <BellRing size={15} />}
                  Enable notifications on this device
                </button>
              )}
              {supported && hasSubscription && (
                <button
                  type="button"
                  onClick={() => void handleDisablePush()}
                  disabled={pushBusy}
                  className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pushBusy ? <Loader2 size={15} className="animate-spin" /> : null}
                  Disable notifications on this device
                </button>
              )}
              {supported && (
                <button
                  type="button"
                  onClick={() => void refreshPushState()}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <RefreshCw size={13} />
                  Refresh status
                </button>
              )}
            </div>

            {showEnableButton && pushConfigured && (
              <p className="text-xs text-muted">
                Selecting enable will ask your browser for notification permission.
              </p>
            )}
          </div>
        </section>

        {/* Preferences */}
        <section className="card p-5 sm:p-6" aria-labelledby="preferences-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="preferences-heading" className="text-base font-semibold text-ink">
                Notification preferences
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Turn each type on or off for in-app alerts and push notifications.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck size={13} />
              Only accepted friends can trigger friend-post alerts
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
              <Loader2 size={18} className="animate-spin" />
              Loading preferences...
            </div>
          ) : preferencesError ? (
            <div className="py-10 text-center" role="alert">
              <p className="text-sm font-semibold text-ink">Couldn&apos;t load preferences</p>
              <p className="mt-1 text-xs text-muted">{preferencesError}</p>
              <button
                type="button"
                onClick={() => void loadPreferences()}
                className="btn-secondary mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm"
              >
                <RefreshCw size={14} />
                Try again
              </button>
            </div>
          ) : (
            <>
              <div className="mt-5 overflow-hidden rounded-xl border border-line">
                <div className="hidden grid-cols-[1fr_44px_44px] items-center gap-6 border-b border-line bg-subtle px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted sm:grid">
                  <span>Type</span>
                  <span className="text-center">In-app</span>
                  <span className="text-center">Push</span>
                </div>
                <ul className="divide-y divide-line">
                  {PREFERENCE_ROWS.map((row) => {
                    const preference =
                      preferences.find((item) => item.notificationType === row.type) ?? {
                        notificationType: row.type,
                        inAppEnabled: true,
                        pushEnabled: true,
                      };
                    const labelId = `pref-${row.type}`;
                    return (
                      <li
                        key={row.type}
                        className="px-4 py-3 sm:grid sm:grid-cols-[1fr_44px_44px] sm:items-center sm:gap-6"
                      >
                        <div className="min-w-0">
                          <p id={labelId} className="text-sm font-medium text-ink">
                            {row.label}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">{row.description}</p>
                        </div>
                        <div className="mt-3 flex items-center gap-6 sm:contents sm:mt-0">
                          <div className="flex items-center gap-2 sm:block">
                            <span className="text-xs text-muted sm:hidden">In-app</span>
                            <Toggle
                              checked={preference.inAppEnabled}
                              onChange={() =>
                                updatePreference(row.type, 'inAppEnabled', !preference.inAppEnabled)
                              }
                              label={`${row.label} in-app notifications`}
                            />
                          </div>
                          <div className="flex items-center gap-2 sm:block">
                            <span className="text-xs text-muted sm:hidden">Push</span>
                            <Toggle
                              checked={preference.pushEnabled}
                              onChange={() =>
                                updatePreference(row.type, 'pushEnabled', !preference.pushEnabled)
                              }
                              label={`${row.label} push notifications`}
                            />
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  {isDirty ? 'You have unsaved changes.' : 'All changes are saved.'}
                </p>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={!isDirty || saving}
                  className="btn inline-flex items-center gap-2 px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  Save preferences
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
};

export default NotificationSettings;
