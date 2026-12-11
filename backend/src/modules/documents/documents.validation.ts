import mongoose from 'mongoose';
import { z } from 'zod';

export const objectIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid document ID',
  }),
});

export const listDocumentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(['ALL', 'UPLOADED', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  mimeType: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;
