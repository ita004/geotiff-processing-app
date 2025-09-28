/**
 * Output routes - serve processed files
 */

import { Router, Request, Response } from 'express';
import { promises as fs } from 'fs';
import path from 'path';
import { StatusCodes } from 'http-status-codes';
import config from '../config';
import { asyncHandler, createError } from '../middleware/errorHandler';
import logger from '../utils/logger';

const router = Router();

/**
 * GET /api/outputs/:jobId/:filename
 * Serve processed output files
 */
router.get('/:jobId/:filename', asyncHandler(async (req: Request, res: Response) => {
  const { jobId, filename } = req.params;

  // Validate filename to prevent directory traversal
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    throw createError('Invalid filename', StatusCodes.BAD_REQUEST);
  }

  const filePath = path.join(config.outputDir, jobId, filename);

  try {
    // Check if file exists
    await fs.access(filePath);
    
    // Get file stats
    const stats = await fs.stat(filePath);
    
    logger.info(`Serving output file: ${filePath}`);

    // Set appropriate headers based on file type
    const ext = path.extname(filename).toLowerCase();
    let contentType = 'application/octet-stream';
    
    if (ext === '.tif' || ext === '.tiff') {
      contentType = 'image/tiff';
    } else if (ext === '.png') {
      contentType = 'image/png';
    } else if (ext === '.json') {
      contentType = 'application/json';
    }
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', stats.size);
    
    // For PNG previews, serve inline; for TIFFs, serve as attachment
    if (ext === '.png') {
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    } else {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    }

    // Stream the file
    res.sendFile(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw createError('File not found', StatusCodes.NOT_FOUND);
    }
    throw createError('Failed to serve file', StatusCodes.INTERNAL_SERVER_ERROR);
  }
}));

export default router;
