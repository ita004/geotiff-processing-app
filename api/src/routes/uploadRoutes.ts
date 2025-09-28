/**
 * Upload routes - file upload endpoints
 */

import { Router } from 'express';
import { upload, handleMulterError } from '../middleware/upload';
import { uploadFile, getUpload, getAllUploads, deleteUpload } from '../controllers/uploadController';

const router = Router();

/**
 * POST /api/upload
 * Upload a GeoTIFF file
 */
router.post('/', upload.single('file'), handleMulterError, uploadFile);

/**
 * GET /api/upload/:imageId
 * Get upload information by ID
 */
router.get('/:imageId', getUpload);

/**
 * GET /api/upload
 * Get all uploads
 */
router.get('/', getAllUploads);

/**
 * DELETE /api/upload/:imageId
 * Delete an upload
 */
router.delete('/:imageId', deleteUpload);

export default router;
