import { env } from '../config/env';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'resettoken',
  'tokenhash',
  'jwt',
  'secret',
  'authorization',
  'cookie',
  'apikey',
  'groq_api_key',
  'gemini_api_key',
  'email_pass',
  'smtp_pass',
  'mongo_uri',
]);

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (
      value.startsWith('Bearer ') ||
      value.startsWith('gsk_') ||
      value.startsWith('AQ.') ||
      value.startsWith('AIza') ||
      value.startsWith('re_')
    ) {
      return '[REDACTED]';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        result[k] = '[REDACTED]';
      } else {
        result[k] = redactValue(v, depth + 1);
      }
    }
    return result;
  }
  return value;
}

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  if (level === 'debug' && env.NODE_ENV === 'production') return;
  if (env.NODE_ENV === 'test' && level !== 'error') return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta: redactValue(meta) } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog('error', message, meta),
  debug: (message: string, meta?: Record<string, unknown>) => writeLog('debug', message, meta),
};
