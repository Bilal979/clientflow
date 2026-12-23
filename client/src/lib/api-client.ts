import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { env } from '../config/env.ts';
import { ApiError, type BackendErrorBody } from './api-error.ts';

export interface ApiSuccessResponse<T> {
  data: T;
}

export const httpClient = axios.create({
  baseURL: env.apiBaseUrl,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

function normalizeAxiosError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<BackendErrorBody>;

    if (axiosError.response) {
      const { status, data } = axiosError.response;
      const backendError = data?.error;

      return new ApiError(
        status,
        backendError?.code ?? 'HTTP_ERROR',
        backendError?.message ?? `Request failed with status ${status}`,
        backendError?.details
      );
    }

    if (axiosError.request) {
      return new ApiError(
        0,
        'NETWORK_ERROR',
        'Unable to reach the server. Please check your connection.'
      );
    }

    return new ApiError(0, 'REQUEST_ERROR', axiosError.message || 'Request configuration failed');
  }

  if (error instanceof Error) {
    return new ApiError(0, 'UNKNOWN_ERROR', error.message);
  }

  return new ApiError(0, 'UNKNOWN_ERROR', 'An unexpected error occurred');
}

httpClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeAxiosError(error))
);

export const api = {
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await httpClient.get<ApiSuccessResponse<T>>(url, config);
    return response.data.data;
  },

  async post<T, TBody = unknown>(
    url: string,
    body?: TBody,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await httpClient.post<ApiSuccessResponse<T>>(url, body, config);
    return response.data.data;
  },

  async put<T, TBody = unknown>(
    url: string,
    body?: TBody,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await httpClient.put<ApiSuccessResponse<T>>(url, body, config);
    return response.data.data;
  },

  async patch<T, TBody = unknown>(
    url: string,
    body?: TBody,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await httpClient.patch<ApiSuccessResponse<T>>(url, body, config);
    return response.data.data;
  },

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await httpClient.delete<ApiSuccessResponse<T>>(url, config);
    return response.data.data;
  },
};
