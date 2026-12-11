import { ServiceUnavailableError, TooManyRequestsError } from './errors';
import { logger } from './logger';

interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  providerName: string;
}

function getStatusCode(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    if ('status' in err && typeof (err as { status?: unknown }).status === 'number') {
      return (err as { status: number }).status;
    }
    if ('statusCode' in err && typeof (err as { statusCode?: unknown }).statusCode === 'number') {
      return (err as { statusCode: number }).statusCode;
    }
  }
  return undefined;
}

function isRetryableStatus(status?: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withProviderRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 600;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = getStatusCode(err);

      if (attempt < maxAttempts && isRetryableStatus(status)) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        logger.warn(`${options.providerName} request failed transiently; retrying`, {
          attempt,
          status,
          delayMs,
        });
        await sleep(delayMs);
        continue;
      }

      if (status === 429) {
        throw new TooManyRequestsError(
          `${options.providerName} rate limit exceeded. Please wait a moment and try again.`
        );
      }

      if (status === 401 || status === 403) {
        throw new ServiceUnavailableError(
          `${options.providerName} authentication failed. Verify the API key in backend/.env.`
        );
      }

      const message =
        err instanceof Error ? err.message : `${options.providerName} request failed`;
      logger.error(`${options.providerName} API error`, {
        status,
        errorMessage: message,
      });
      throw new ServiceUnavailableError(`${options.providerName} service error: ${message}`);
    }
  }

  throw lastError;
}
