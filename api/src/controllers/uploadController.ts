/**
 * Upload controller - handles file upload requests
 */

import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ApiResponse, UploadRequest } from '../types';
import uploadService from '../services/uploadService';
import { asyncHandler, createError } from '../middleware/errorHandler';
import logger from '../utils/logger';

/**
 * Handle file upload
 */
export const uploadFile = asyncHandler(async (req: UploadRequest, res: Response) => {
  if (!req.file) {
    throw createError('No file provided', StatusCodes.BAD_REQUEST);
  }

  logger.info(`Processing upload: ${req.file.originalname} (${req.file.size} bytes)`);

  try {
    const uploadedImage = await uploadService.processUpload(req.file);

    const response: ApiResponse = {
      success: true,
      data: {
        imageId: uploadedImage.imageId,
        filename: uploadedImage.filename,
        originalName: uploadedImage.originalName,
        size: uploadedImage.size,
      },
      message: 'File uploaded successfully',
    };

    res.status(StatusCodes.CREATED).json(response);
  } catch (error) {
    logger.error('Upload processing failed:', error);
    throw createError((error as Error).message, StatusCodes.BAD_REQUEST);
  }
});

/**
 * Get upload information by ID
 */
export const getUpload = asyncHandler(async (req: Request, res: Response) => {
  const { imageId } = req.params;

  const upload = uploadService.getUpload(imageId);
  if (!upload) {
    throw createError('Upload not found', StatusCodes.NOT_FOUND);
  }

  const response: ApiResponse = {
    success: true,
    data: {
      imageId: upload.imageId,
      filename: upload.filename,
      originalName: upload.originalName,
      size: upload.size,
      uploadedAt: upload.uploadedAt,
    },
  };

  res.json(response);
});

/**
 * Get all uploads
 */
export const getAllUploads = asyncHandler(async (req: Request, res: Response) => {
  const uploads = uploadService.getAllUploads();

  const response: ApiResponse = {
    success: true,
    data: uploads.map(upload => ({
      imageId: upload.imageId,
      filename: upload.filename,
      originalName: upload.originalName,
      size: upload.size,
      uploadedAt: upload.uploadedAt,
    })),
  };

  res.json(response);
});

/**
 * Delete upload
 */
export const deleteUpload = asyncHandler(async (req: Request, res: Response) => {
  const { imageId } = req.params;

  const deleted = await uploadService.deleteUpload(imageId);
  if (!deleted) {
    throw createError('Upload not found', StatusCodes.NOT_FOUND);
  }

  const response: ApiResponse = {
    success: true,
    message: 'Upload deleted successfully',
  };

  res.json(response);
});
