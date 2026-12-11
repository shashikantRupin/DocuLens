import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { chatLimiter } from '../../middleware/rateLimit.middleware';
import { validate } from '../../middleware/validate.middleware';
import { chatController } from './chat.controller';
import { chatRequestSchema } from './chat.validation';

const router = Router();

router.use(requireAuth);

router.post(
  '/',
  chatLimiter,
  validate({ body: chatRequestSchema }),
  chatController.ask.bind(chatController)
);

export default router;
