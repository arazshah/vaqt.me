import { apiFetch } from './api-client';

export function cardMessagePost<T>(
  path: string,
  body: object = {},
  guest = false,
) {
  return apiFetch<T>(
    `/card-messaging/${path}`,
    { method: 'POST', body: JSON.stringify(body) },
    { redirectOnAuthFailure: !guest },
  );
}
