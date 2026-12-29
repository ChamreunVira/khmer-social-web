import axios, { AxiosError, type AxiosInstance, type AxiosResponse } from 'axios';
import { getToken } from '../utils/tokenManager';

const baseUrl = import.meta.env.VITE_API_URL || 'https://khmer-social-api.onrender.com/api/v1';

export const api: AxiosInstance = axios.create({
  baseURL: baseUrl,
  timeout: 15000,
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
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response: AxiosResponse) => response.data,
  (error: AxiosError) => Promise.reject(error),
);
