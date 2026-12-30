import axios, { type AxiosError, type AxiosInstance, type AxiosProgressEvent, type AxiosRequestConfig, type AxiosResponse } from 'axios';
import { getToken } from '../utils/tokenManager';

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

export const api: AxiosInstance = axios.create({
  baseURL: baseUrl,
  timeout: DEFAULT_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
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

api.interceptors.response.use(
  (response: AxiosResponse) => response.data,
  (error: AxiosError) => Promise.reject(error),
);
