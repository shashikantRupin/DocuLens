import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  MONGO_URI: z.string().min(1).optional(),

  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('dev-only-insecure-secret-change-in-production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_DOMAIN: z.string().optional(),

  EMAIL_HOST: z.string().default('smtp.gmail.com'),
  EMAIL_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  EMAIL_USER: z.string().optional(),
  EMAIL_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('ViralLens <noreply@virallens.local>'),
  RESEND_API_KEY: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),

  GROQ_API_KEY: z.string().optional(),
  GROQ_CHAT_MODEL: z.string().default('openai/gpt-oss-120b'),

  GEMINI_API_KEY: z.string().optional(),
  GEMINI_EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().default(768),

  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().optional(),

  MAX_FILE_SIZE: z.coerce.number().int().positive().default(15 * 1024 * 1024),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  LOCAL_STORAGE_DIR: z.string().default('./uploads'),

  VECTOR_SEARCH_MODE: z.enum(['atlas', 'local']).default('atlas'),
  ATLAS_VECTOR_INDEX_NAME: z.string().default('vector_index'),
  RAG_CHUNK_SIZE: z.coerce.number().int().min(200).max(8000).default(1200),
  RAG_CHUNK_OVERLAP: z.coerce.number().int().min(0).max(2000).default(200),
  RAG_TOP_K: z.coerce.number().int().min(1).max(20).default(6),
  RAG_MIN_SCORE: z.coerce.number().min(0).max(1).default(0.62),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(): EnvConfig {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  if (
    parsed.data.NODE_ENV === 'production' &&
    parsed.data.JWT_SECRET === 'dev-only-insecure-secret-change-in-production'
  ) {
    throw new Error('JWT_SECRET must be explicitly configured in production');
  }

  return parsed.data;
}

export const env = loadEnv();

/**
 * Returns the deduplicated list of allowed browser origins for CORS, CSP frameAncestors,
 * and CSRF origin checks.
 */
export function getAllowedOrigins(): string[] {
  const candidates = [
    env.FRONTEND_URL,
    'https://doculens-4u8.pages.dev',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    ...(env.CORS_ORIGINS ? env.CORS_ORIGINS.split(',') : []),
  ];

  const normalized = candidates
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return Array.from(new Set(normalized));
}

/**
 * Checks whether a request Origin is allowed for CORS and CSRF validation.
 * Allows configured origins, Cloudflare Pages preview URLs for doculens-4u8,
 * and localhost/127.0.0.1 dev origins on any port.
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  if (getAllowedOrigins().includes(normalized)) {
    return true;
  }
  if (/^https:\/\/[a-z0-9-]+\.doculens-4u8\.pages\.dev$/i.test(normalized)) {
    return true;
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
    return true;
  }
  return false;
}
