import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosProgressEvent,
  type AxiosRequestConfig,
} from 'axios';
import { getToken, removeToken } from '../utils/tokenManager';
import { notifyUnauthorized } from './authEvents';

const baseUrl = import.meta.env.VITE_API_URL || 'https://khmer-social-api.onrender.com/api/v1';

const DEFAULT_TIMEOUT_MS = 30_000;
const configuredUploadTimeout = Number(import.meta.env.VITE_UPLOAD_TIMEOUT_MS);
export const UPLOAD_TIMEOUT_MS =
  Number.isFinite(configuredUploadTimeout) && configuredUploadTimeout > 0
    ? configuredUploadTimeout
    : 10 * 60 * 1000;

export interface UploadRequestOptions {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  timeout?: number;
}

export const buildUploadConfig = ({
  onProgress,
  signal,
  timeout,
}: UploadRequestOptions = {}): AxiosRequestConfig => ({
  timeout: timeout ?? UPLOAD_TIMEOUT_MS,
  signal,
  onUploadProgress: onProgress
    ? (event: AxiosProgressEvent) => {
        if (event.total && event.total > 0) {
          const percent = Math.round((event.loaded * 100) / event.total);
          onProgress(Math.min(100, Math.max(0, percent)));
        }
      }
    : undefined,
});

const http: AxiosInstance = axios.create({
  baseURL: baseUrl,
  timeout: DEFAULT_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
      // Media uploads can take much longer than regular API calls on slow connections.
      if (config.timeout === DEFAULT_TIMEOUT_MS) {
        config.timeout = UPLOAD_TIMEOUT_MS;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url ?? '';
    const isAuthEndpoint = requestUrl.startsWith('/auth/');

    if (status === 401 && !isAuthEndpoint) {
      removeToken();
      notifyUnauthorized();
    }

    return Promise.reject(error);
  },
);

/**
 * Typed request helper that unwraps Axios' `AxiosResponse` so callers receive
 * the response body directly instead of relying on `as unknown as` casts.
 */
export const apiRequest = async <T>(config: AxiosRequestConfig): Promise<T> => {
  const response = await http.request<T>(config);
  return response.data;
};

export const apiGet = <T>(url: string, config?: AxiosRequestConfig): Promise<T> =>
  apiRequest<T>({ ...config, method: 'GET', url });

export const apiPost = <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => apiRequest<T>({ ...config, method: 'POST', url, data });

export const apiPut = <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => apiRequest<T>({ ...config, method: 'PUT', url, data });

export const apiPatch = <T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> => apiRequest<T>({ ...config, method: 'PATCH', url, data });

export const apiDelete = <T>(url: string, config?: AxiosRequestConfig): Promise<T> =>
  apiRequest<T>({ ...config, method: 'DELETE', url });
