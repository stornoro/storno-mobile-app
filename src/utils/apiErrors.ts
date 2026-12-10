import { isAxiosError } from 'axios';

/** HTTP status of a failed request, or undefined for network errors and non-HTTP failures. */
export function getHttpStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}

/**
 * 402 `PLAN_LIMIT`: the backend refuses a feature (push, realtime, ...) for the
 * organization's plan. It is an expected state of the account, not a bug, so
 * callers should stop retrying quietly instead of reporting it.
 */
export function isPlanLimitError(error: unknown): boolean {
  return getHttpStatus(error) === 402;
}

/** Request never reached the server (offline, DNS, timeout). */
export function isNetworkError(error: unknown): boolean {
  return isAxiosError(error) && !error.response;
}
