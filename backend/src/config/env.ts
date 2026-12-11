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

  AI_PROVIDER: z.enum(['groq', 'openai']).default('groq'),
  GROQ_API_KEY: z.string().optional(),
  GROQ_CHAT_MODEL: z.string().default('openai/gpt-oss-120b'),

  EMBEDDING_PROVIDER: z.enum(['local', 'openai']).default('local'),
  LOCAL_EMBEDDING_MODEL: z.string().default('Xenova/all-MiniLM-L6-v2'),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().default(384),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_CHAT_MODEL: z.string().default('gpt-4o-mini'),
  OPENAI_EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
  OPENAI_EMBEDDING_DIMENSIONS: z.coerce.number().int().positive().default(1536),

  FRONTEND_URL: z.string().url().default('http://localhost:3000'),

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
