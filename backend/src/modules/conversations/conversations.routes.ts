import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { conversationsController } from './conversations.controller';
import {
  conversationIdParamSchema,
  createConversationSchema,
  listConversationsQuerySchema,
  updateConversationSchema,
} from './conversations.validation';

const router = Router();

router.use(requireAuth);

router.post(
  '/',
  validate({ body: createConversationSchema }),
  conversationsController.create.bind(conversationsController)
);

router.get(
  '/',
  validate({ query: listConversationsQuerySchema }),
  conversationsController.list.bind(conversationsController)
);

router.get(
  '/:id',
  validate({ params: conversationIdParamSchema }),
  conversationsController.getById.bind(conversationsController)
);

router.patch(
  '/:id',
  validate({ params: conversationIdParamSchema, body: updateConversationSchema }),
  conversationsController.update.bind(conversationsController)
);

router.delete(
  '/:id',
  validate({ params: conversationIdParamSchema }),
  conversationsController.remove.bind(conversationsController)
);

export default router;
