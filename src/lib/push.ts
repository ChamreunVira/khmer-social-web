import { deleteToken, getToken } from 'firebase/messaging';
import { notificationService } from '../service/notificationService';
import type { PushPublicKeyInfo } from '../types/notification';
import {
  FIREBASE_VAPID_KEY,
  getFirebaseMessagingInstance,
  isFirebaseConfigured,
} from './firebase';

const FCM_TOKEN_STORAGE_KEY = 'kh_social_fcm_token';
const FCM_SW_PATH = '/firebase-messaging-sw.js';
const VAPID_SW_PATH = '/sw.js';

export type PushPermissionState = 'unsupported' | NotificationPermission;

export const isPushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

export const isIosDevice = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window);
};

export const isStandaloneMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
};

export const getPushPermission = (): PushPermissionState => {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
};

export const getActiveServiceWorkerPath = (): string =>
  isFirebaseConfigured() ? FCM_SW_PATH : VAPID_SW_PATH;

export const registerServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register(getActiveServiceWorkerPath(), { scope: '/' });
  } catch (error) {
    console.warn('Service worker registration failed:', error);
    return null;
  }
};

const getRegistration = async (): Promise<ServiceWorkerRegistration> => {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing) return existing;
  const registered = await registerServiceWorker();
  if (!registered) {
    throw new Error('Push notifications are not available in this browser.');
  }
  return registered;
};

export const urlBase64ToUint8Array = (base64String: string): Uint8Array<ArrayBuffer> => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

const arrayBufferToBase64Url = (buffer: ArrayBuffer | null): string => {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const detectBrowserName = (): string => {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Browser';
};

const buildDeviceName = (): string => {
  const browser = detectBrowserName();
  const navigatorWithHints = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform = navigatorWithHints.userAgentData?.platform || navigator.platform || 'Device';
  return `${browser} on ${platform}`.slice(0, 255);
};

const getStoredFcmToken = (): string | null => {
  try {
    return localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

const setStoredFcmToken = (token: string | null): void => {
  try {
    if (token) {
      localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
};

export const hasActivePushRegistration = async (): Promise<boolean> => {
  if (!isPushSupported()) return false;
  if (isFirebaseConfigured() && getStoredFcmToken() && Notification.permission === 'granted') {
    return true;
  }
  const subscription = await getCurrentPushSubscription();
  return Boolean(subscription);
};

export const fetchPushPublicKey = async (): Promise<PushPublicKeyInfo> => {
  const response = await notificationService.getPushPublicKey();
  if (!response.success || !response.data) {
    throw new Error(response.message || 'Could not load push notification configuration.');
  }
  return response.data;
};

export const getCurrentPushSubscription = async (): Promise<PushSubscription | null> => {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch (error) {
    console.warn('Could not read current push subscription:', error);
    return null;
  }
};

export const enablePushNotifications = async (): Promise<PushSubscription | string> => {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported in this browser.');
  }

  if (Notification.permission === 'denied') {
    throw new Error(
      'Notifications are blocked for this site. Allow notifications in your browser settings, then try again.',
    );
  }

  if (Notification.permission !== 'granted') {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Notification permission was not granted.');
    }
  }

  // Primary path: Firebase Cloud Messaging (FCM)
  if (isFirebaseConfigured()) {
    const messaging = await getFirebaseMessagingInstance();
    if (!messaging) {
      throw new Error('Firebase Cloud Messaging is not supported in this browser.');
    }
    const registration = await getRegistration();
    await navigator.serviceWorker.ready;

    const token = await getToken(messaging, {
      vapidKey: FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    if (!token) {
      throw new Error('Could not generate a push notification token. Please try again.');
    }

    const response = await notificationService.registerDeviceToken({
      token,
      deviceName: buildDeviceName(),
      browser: detectBrowserName(),
    });
    if (!response.success) {
      throw new Error(response.message || 'Could not save this device for push notifications.');
    }
    setStoredFcmToken(token);
    return token;
  }

  // Fallback path: direct standard Web Push (VAPID)
  const publicKeyInfo = await fetchPushPublicKey();
  if (!publicKeyInfo.enabled || !publicKeyInfo.publicKey) {
    throw new Error('Push notifications are not configured by the server yet.');
  }

  const registration = await getRegistration();
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKeyInfo.publicKey),
    });
  }

  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh || arrayBufferToBase64Url(subscription.getKey('p256dh'));
  const auth = json.keys?.auth || arrayBufferToBase64Url(subscription.getKey('auth'));
  if (!p256dh || !auth) {
    throw new Error('Push subscription keys are missing. Please try enabling notifications again.');
  }

  try {
    const response = await notificationService.subscribePush({
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      deviceName: buildDeviceName(),
    });
    if (!response.success) {
      throw new Error(response.message || 'Could not save this device for push notifications.');
    }
  } catch (error) {
    // Keep local and server state in sync when registration fails.
    try {
      await subscription.unsubscribe();
    } catch {
      // ignore cleanup failure
    }
    throw error;
  }

  return subscription;
};

export const disablePushNotifications = async (): Promise<void> => {
  if (!isPushSupported()) return;

  const storedToken = getStoredFcmToken();
  if (storedToken) {
    try {
      await notificationService.unregisterDeviceToken(storedToken);
    } finally {
      setStoredFcmToken(null);
    }
    try {
      const messaging = await getFirebaseMessagingInstance();
      if (messaging) {
        await deleteToken(messaging);
      }
    } catch (error) {
      console.warn('Could not delete local FCM token:', error);
    }
  }

  const subscription = await getCurrentPushSubscription();
  if (subscription) {
    await notificationService.unsubscribePush(subscription.endpoint);
    await subscription.unsubscribe();
  }
};

export const cleanupPushOnLogout = async (): Promise<void> => {
  if (!isPushSupported()) return;
  try {
    const storedToken = getStoredFcmToken();
    if (storedToken) {
      try {
        await notificationService.unregisterDeviceToken(storedToken);
      } catch (error) {
        console.warn('Could not remove FCM token on server during logout:', error);
      }
      setStoredFcmToken(null);
      try {
        const messaging = await getFirebaseMessagingInstance();
        if (messaging) {
          await deleteToken(messaging);
        }
      } catch (error) {
        console.warn('Could not delete local FCM token during logout:', error);
      }
    }

    const subscription = await getCurrentPushSubscription();
    if (!subscription) return;
    try {
      await notificationService.unsubscribePush(subscription.endpoint);
    } catch (error) {
      console.warn('Could not remove push subscription on server during logout:', error);
    }
    try {
      await subscription.unsubscribe();
    } catch (error) {
      console.warn('Could not remove local push subscription during logout:', error);
    }
  } catch (error) {
    console.warn('Push cleanup during logout failed:', error);
  }
};
