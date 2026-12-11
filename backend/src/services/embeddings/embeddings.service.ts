import OpenAI from 'openai';
import { env } from '../../config/env';
import { ServiceUnavailableError } from '../../utils/errors';

export interface EmbeddingsProvider {
  embedTexts(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

const BATCH_SIZE = 50;

class OpenAIEmbeddingsProvider implements EmbeddingsProvider {
  private client: OpenAI | null = null;

  private getClient(): OpenAI {
    if (!env.OPENAI_API_KEY || env.OPENAI_API_KEY.startsWith('sk-your-')) {
      throw new ServiceUnavailableError(
        'OpenAI API key is not configured. Please set OPENAI_API_KEY in backend/.env.'
      );
    }
    if (!this.client) {
      this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    }
    return this.client;
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const client = this.getClient();
    const allEmbeddings: number[][] = [];

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE).map((t) => t.replace(/\s+/g, ' ').trim() || ' ');
      const response = await client.embeddings.create({
        model: env.OPENAI_EMBEDDING_MODEL,
        input: batch,
        ...(env.OPENAI_EMBEDDING_MODEL.startsWith('text-embedding-3-')
          ? { dimensions: env.OPENAI_EMBEDDING_DIMENSIONS }
          : {}),
      });

      const sorted = [...response.data].sort((a, b) => a.index - b.index);
      for (const item of sorted) {
        allEmbeddings.push(item.embedding);
      }
    }

    return allEmbeddings;
  }

  async embedQuery(text: string): Promise<number[]> {
    const [embedding] = await this.embedTexts([text]);
    return embedding;
  }
}

export class EmbeddingsService implements EmbeddingsProvider {
  constructor(private provider: EmbeddingsProvider = new OpenAIEmbeddingsProvider()) {}

  setProvider(provider: EmbeddingsProvider): void {
    this.provider = provider;
  }

  embedTexts(texts: string[]): Promise<number[][]> {
    return this.provider.embedTexts(texts);
  }

  embedQuery(text: string): Promise<number[]> {
    return this.provider.embedQuery(text);
  }
}

export const embeddingsService = new EmbeddingsService();
