export interface UserDto {
  id: string;
  name: string;
  email: string;
  isEmailVerified: boolean;
  createdAt: string;
}

export type ProcessingStatus = 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface DocumentDto {
  id: string;
  userId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  activeVersionId: string | null;
  activeVersionNumber: number;
  latestVersionNumber: number;
  pageCount: number;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionDto {
  id: string;
  documentId: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  pageCount: number;
  chunkCount: number;
  isActive: boolean;
  activatedAt: string | null;
  createdAt: string;
}

export interface DocumentPageChunkDto {
  id: string;
  chunkIndex: number;
  content: string;
  sectionTitle?: string;
  hasTable: boolean;
}

export interface DocumentPageDto {
  pageNumber: number;
  chunks: DocumentPageChunkDto[];
}

export interface CitationDto {
  index: number;
  documentId: string;
  documentVersionId: string;
  documentName: string;
  pageNumber: number;
  chunkId: string;
  chunkIndex: number;
  snippet: string;
  score: number;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: CitationDto[];
  insufficientEvidence: boolean;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  userId: string;
  title: string;
  documentIds: string[];
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  lastMessagePreview?: string;
}

export interface DashboardStatsResponse {
  stats: {
    totalDocuments: number;
    completedDocuments: number;
    processingDocuments: number;
    failedDocuments: number;
    totalChunks: number;
    totalConversations: number;
  };
  recentDocuments: Array<{
    id: string;
    originalFilename: string;
    mimeType: string;
    fileSize: number;
    processingStatus: ProcessingStatus;
    activeVersionNumber: number;
    pageCount: number;
    chunkCount: number;
    createdAt: string;
    updatedAt: string;
  }>;
  recentConversations: Array<{
    id: string;
    title: string;
    documentIds: string[];
    lastMessageAt: string;
    createdAt: string;
  }>;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}
