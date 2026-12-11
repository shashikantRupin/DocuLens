export interface SaveFileParams {
  userId: string;
  documentId: string;
  versionNumber: number;
  originalFilename: string;
  mimeType: string;
  buffer: Buffer;
}

export interface StoredFile {
  storageKey: string;
  provider: 'local' | 's3';
  size: number;
  mimeType: string;
}

export interface StorageProvider {
  save(params: SaveFileParams): Promise<StoredFile>;
  readBuffer(storageKey: string): Promise<Buffer>;
  getReadStream(storageKey: string): Promise<NodeJS.ReadableStream>;
  delete(storageKey: string): Promise<void>;
  exists(storageKey: string): Promise<boolean>;
}
