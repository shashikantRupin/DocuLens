import mongoose from 'mongoose';
import { z } from 'zod';

export const chatRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, 'Please enter a question')
    .max(2000, 'Question must be at most 2000 characters'),
  conversationId: z
    .string()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: 'Invalid conversation ID',
    })
    .optional(),
  documentIds: z
    .array(
      z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
        message: 'Invalid document ID',
      })
    )
    .max(50)
    .optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
