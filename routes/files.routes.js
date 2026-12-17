import express from 'express';
import { authenticate } from '../middlewares/auth.middlewares.js';
import uploadFiles from '../middlewares/upload_files.middleware.js';
import FilesController from '../controllers/files.controller.js';

const router = express.Router();

router.use(authenticate);

router.post('/api/files/create', uploadFiles.single('File'), FilesController.uploadFile);
router.post('/api/files/list', FilesController.listFiles);
router.post('/api/files/get', FilesController.getFile);
router.get('/api/files/delete', FilesController.deleteFile);

export default router;
