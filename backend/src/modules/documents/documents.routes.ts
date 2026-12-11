import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env';
import { requireAuth } from '../../middleware/auth.middleware';
import { uploadLimiter } from '../../middleware/rateLimit.middleware';
import { validate } from '../../middleware/validate.middleware';
import { documentsController } from './documents.controller';
import { listDocumentsQuerySchema, objectIdParamSchema } from './documents.validation';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_FILE_SIZE,
    files: 1,
  },
});

const router = Router();

router.use(requireAuth);

router.post(
  '/upload',
  uploadLimiter,
  upload.single('file'),
  documentsController.upload.bind(documentsController)
);

router.get(
  '/',
  validate({ query: listDocumentsQuerySchema }),
  documentsController.list.bind(documentsController)
);

router.get(
  '/:id',
  validate({ params: objectIdParamSchema }),
  documentsController.getById.bind(documentsController)
);

router.get(
  '/:id/versions',
  validate({ params: objectIdParamSchema }),
  documentsController.getVersions.bind(documentsController)
);

router.get(
  '/:id/pages',
  validate({ params: objectIdParamSchema }),
  documentsController.getPages.bind(documentsController)
);

router.get(
  '/:id/file',
  validate({ params: objectIdParamSchema }),
  documentsController.streamFile.bind(documentsController)
);

router.post(
  '/:id/replace',
  uploadLimiter,
  validate({ params: objectIdParamSchema }),
  upload.single('file'),
  documentsController.replace.bind(documentsController)
);

router.delete(
  '/:id',
  validate({ params: objectIdParamSchema }),
  documentsController.remove.bind(documentsController)
);

export default router;
