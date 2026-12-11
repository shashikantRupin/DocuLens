import { env } from '../../config/env';
import { ServiceUnavailableError } from '../../utils/errors';
import { LocalStorageProvider } from './local.storage';
import { SaveFileParams, StorageProvider, StoredFile } from './storage.interface';

/**
 * Cloud Object Storage (S3 / R2 / GCS) extension point.
 * Implement these methods using @aws-sdk/client-s3 when deploying with STORAGE_PROVIDER=s3.
 */
export class CloudObjectStorageProvider implements StorageProvider {
  async save(_params: SaveFileParams): Promise<StoredFile> {
    throw new ServiceUnavailableError(
      'S3 storage provider requires AWS SDK configuration. Set STORAGE_PROVIDER=local for local storage.'
    );
  }

  async readBuffer(_storageKey: string): Promise<Buffer> {
    throw new ServiceUnavailableError('S3 storage provider is not configured');
  }

  async getReadStream(_storageKey: string): Promise<NodeJS.ReadableStream> {
    throw new ServiceUnavailableError('S3 storage provider is not configured');
  }

  async delete(_storageKey: string): Promise<void> {
    throw new ServiceUnavailableError('S3 storage provider is not configured');
  }

  async exists(_storageKey: string): Promise<boolean> {
    return false;
  }
}

export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === 's3') {
    return new CloudObjectStorageProvider();
  }
  return new LocalStorageProvider(env.LOCAL_STORAGE_DIR);
}

let activeProvider: StorageProvider = createStorageProvider();

export function setStorageProvider(provider: StorageProvider): void {
  activeProvider = provider;
}

export const storageProvider: StorageProvider = {
  save: (params) => activeProvider.save(params),
  readBuffer: (storageKey) => activeProvider.readBuffer(storageKey),
  getReadStream: (storageKey) => activeProvider.getReadStream(storageKey),
  delete: (storageKey) => activeProvider.delete(storageKey),
  exists: (storageKey) => activeProvider.exists(storageKey),
};
