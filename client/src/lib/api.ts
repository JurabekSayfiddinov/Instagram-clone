import axios, { type InternalAxiosRequestConfig } from "axios";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: 15000,
});

type RetryConfig = InternalAxiosRequestConfig & { retriedDatabase?: boolean };

api.interceptors.response.use(undefined, (error: unknown) => {
  if (!axios.isAxiosError(error)) throw error;
  const config: RetryConfig | undefined = error.config;
  if (config?.method !== "get" || config.signal?.aborted || config.retriedDatabase || error.response?.status !== 503) throw error;
  config.retriedDatabase = true;
  return api.request(config);
});
