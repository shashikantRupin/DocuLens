import path from 'path';
import { env } from '../config/env';
import { BadRequestError } from './errors';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

export const EXTENSION_TO_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
};

export function sanitizeFilename(filename: string): string {
  const base = path.basename(filename).trim();
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'document';
  }
  return cleaned.slice(0, 180);
}

export function validateUploadedFile(file?: Express.Multer.File): {
  resolvedMimeType: string;
  originalFilename: string;
} {
  if (!file) {
    throw new BadRequestError('Please attach a document file to upload');
  }

  if (!file.buffer || file.size === 0) {
    throw new BadRequestError('Uploaded file cannot be empty');
  }

  if (file.size > env.MAX_FILE_SIZE) {
    const maxMb = Math.round((env.MAX_FILE_SIZE / (1024 * 1024)) * 10) / 10;
    throw new BadRequestError(`File size exceeds the ${maxMb}MB limit`);
  }

  const ext = path.extname(file.originalname).toLowerCase();
  const expectedMime = EXTENSION_TO_MIME[ext];

  if (!expectedMime) {
    throw new BadRequestError(
      'Unsupported file type. Only PDF, DOCX, and TXT files are supported.'
    );
  }

  // Some browsers send application/octet-stream for .docx/.txt, so validate against magic bytes too
  if (
    file.mimetype &&
    file.mimetype !== 'application/octet-stream' &&
    !ALLOWED_MIME_TYPES.has(file.mimetype)
  ) {
    throw new BadRequestError(
      'Unsupported file MIME type. Only PDF, DOCX, and TXT files are supported.'
    );
  }

  if (expectedMime === 'application/pdf') {
    const header = file.buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new BadRequestError('File content does not match a valid PDF document');
    }
  } else if (
    expectedMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    if (
      file.buffer.length < 4 ||
      file.buffer[0] !== 0x50 ||
      file.buffer[1] !== 0x4b ||
      file.buffer[2] !== 0x03 ||
      file.buffer[3] !== 0x04
    ) {
      throw new BadRequestError('File content does not match a valid DOCX document');
    }
  } else if (expectedMime === 'text/plain') {
    // Reject binary files masquerading as .txt by checking for NUL bytes in sample
    const sample = file.buffer.subarray(0, Math.min(file.buffer.length, 4096));
    if (sample.includes(0x00)) {
      throw new BadRequestError('TXT file appears to contain binary data');
    }
  }

  return {
    resolvedMimeType: expectedMime,
    originalFilename: path.basename(file.originalname).trim() || `document${ext}`,
  };
}
