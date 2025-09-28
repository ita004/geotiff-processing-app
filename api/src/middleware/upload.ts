/**
 * File upload middleware configuration
 */

import multer from 'multer';
import path from 'path';
import { Request } from 'express';
import config from '../config';
import { createError } from './errorHandler';

/**
 * Configure multer storage
 */
const storage = multer.diskStorage({
  destination: (req: Request, file: Express.Multer.File, cb) => {
    cb(null, config.uploadDir);
  },
  filename: (req: Request, file: Express.Multer.File, cb) => {
    // Generate temporary filename - will be renamed by upload service
    const tempName = `temp_${Date.now()}_${Math.random().toString(36).substring(7)}${path.extname(file.originalname)}`;
    cb(null, tempName);
  },
});

/**
 * File filter function
 */
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimeTypes = config.allowedMimeTypes;
  const allowedExtensions = ['.tif', '.tiff'];
  
  const hasValidMimeType = allowedMimeTypes.includes(file.mimetype);
  const hasValidExtension = allowedExtensions.some(ext => 
    file.originalname.toLowerCase().endsWith(ext)
  );
  
  if (hasValidMimeType || hasValidExtension) {
    cb(null, true);
  } else {
    cb(createError('Only GeoTIFF files (.tif, .tiff) are allowed', 400));
  }
};

/**
 * Multer upload configuration
 */
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.maxFileSize,
    files: 1, // Only allow single file upload
  },
});

/**
 * Error handling for multer
 */
export const handleMulterError = (error: any, req: Request, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return next(createError(`File size exceeds maximum allowed size of ${config.maxFileSize / (1024 * 1024)}MB`, 400));
      case 'LIMIT_FILE_COUNT':
        return next(createError('Only one file can be uploaded at a time', 400));
      case 'LIMIT_UNEXPECTED_FILE':
        return next(createError('Unexpected field name for file upload', 400));
      default:
        return next(createError('File upload error', 400));
    }
  }
  next(error);
};
