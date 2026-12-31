const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://khmer-social-api.onrender.com/api/v1';

export const getWebSocketUrl = (): string => {
  const normalized = API_BASE_URL.replace(/\/+$/, '');
  if (normalized.startsWith('https://')) {
    return `${normalized.replace(/^https:\/\//, 'wss://')}/ws`;
  }
  if (normalized.startsWith('http://')) {
    return `${normalized.replace(/^http:\/\//, 'ws://')}/ws`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${normalized}/ws`;
};
