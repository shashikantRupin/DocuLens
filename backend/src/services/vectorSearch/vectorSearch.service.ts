import mongoose from 'mongoose';
import { env } from '../../config/env';
import { DocumentChunkModel } from '../../modules/documents/documentChunk.model';

export interface VectorSearchParams {
  userId: string;
  queryVector: number[];
  documentIds?: string[];
  topK?: number;
  minScore?: number;
}

export interface RetrievedChunk {
  chunkId: string;
  userId: string;
  documentId: string;
  documentVersionId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  sectionTitle?: string;
  hasTable: boolean;
  score: number;
}

export function cosineSimilarityNormalized(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  if (denom === 0) return 0;
  const rawCosine = Math.max(-1, Math.min(1, dot / denom));
  // Atlas Vector Search cosine similarity normalizes scores to (1 + cosine) / 2 in [0, 1]
  return (1 + rawCosine) / 2;
}

export class VectorSearchService {
  async search(params: VectorSearchParams): Promise<RetrievedChunk[]> {
    const topK = params.topK ?? env.RAG_TOP_K;
    const minScore = params.minScore ?? env.RAG_MIN_SCORE;

    if (params.documentIds && params.documentIds.length === 0) {
      return [];
    }

    if (env.VECTOR_SEARCH_MODE === 'local') {
      return this.searchLocal(params, topK, minScore);
    }

    return this.searchAtlas(params, topK, minScore);
  }

  private async searchAtlas(
    params: VectorSearchParams,
    topK: number,
    minScore: number
  ): Promise<RetrievedChunk[]> {
    const userObjectId = new mongoose.Types.ObjectId(params.userId);
    const documentObjectIds = params.documentIds?.map((id) => new mongoose.Types.ObjectId(id));

    const filter: Record<string, unknown> = {
      userId: userObjectId,
      isActiveVersion: true,
    };

    if (documentObjectIds && documentObjectIds.length > 0) {
      filter.documentId = { $in: documentObjectIds };
    }

    const results = await DocumentChunkModel.aggregate<{
      _id: mongoose.Types.ObjectId;
      userId: mongoose.Types.ObjectId;
      documentId: mongoose.Types.ObjectId;
      documentVersionId: mongoose.Types.ObjectId;
      chunkIndex: number;
      pageNumber: number;
      content: string;
      metadata: {
        documentName: string;
        sectionTitle?: string;
        hasTable?: boolean;
      };
      score: number;
    }>([
      {
        $vectorSearch: {
          index: env.ATLAS_VECTOR_INDEX_NAME,
          path: 'embedding',
          queryVector: params.queryVector,
          numCandidates: Math.max(topK * 15, 100),
          limit: topK,
          filter,
        },
      },
      {
        $project: {
          _id: 1,
          userId: 1,
          documentId: 1,
          documentVersionId: 1,
          chunkIndex: 1,
          pageNumber: 1,
          content: 1,
          metadata: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ]);

    return results
      .filter(
        (row) =>
          row.userId.toString() === params.userId &&
          typeof row.score === 'number' &&
          row.score >= minScore
      )
      .map((row) => ({
        chunkId: row._id.toString(),
        userId: row.userId.toString(),
        documentId: row.documentId.toString(),
        documentVersionId: row.documentVersionId.toString(),
        documentName: row.metadata?.documentName || 'Document',
        pageNumber: row.pageNumber,
        chunkIndex: row.chunkIndex,
        content: row.content,
        sectionTitle: row.metadata?.sectionTitle,
        hasTable: Boolean(row.metadata?.hasTable),
        score: row.score,
      }));
  }

  private async searchLocal(
    params: VectorSearchParams,
    topK: number,
    minScore: number
  ): Promise<RetrievedChunk[]> {
    const query: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(params.userId),
      isActiveVersion: true,
    };

    if (params.documentIds && params.documentIds.length > 0) {
      query.documentId = {
        $in: params.documentIds.map((id) => new mongoose.Types.ObjectId(id)),
      };
    }

    const candidates = await DocumentChunkModel.find(query).lean();

    const scored = candidates
      .map((doc) => ({
        chunkId: doc._id.toString(),
        userId: doc.userId.toString(),
        documentId: doc.documentId.toString(),
        documentVersionId: doc.documentVersionId.toString(),
        documentName: doc.metadata?.documentName || 'Document',
        pageNumber: doc.pageNumber,
        chunkIndex: doc.chunkIndex,
        content: doc.content,
        sectionTitle: doc.metadata?.sectionTitle,
        hasTable: Boolean(doc.metadata?.hasTable),
        score: cosineSimilarityNormalized(params.queryVector, doc.embedding),
      }))
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    return scored;
  }
}

export const vectorSearchService = new VectorSearchService();
