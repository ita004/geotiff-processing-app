/**
 * Job controller - handles processing job requests
 */

import { Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { validationResult } from 'express-validator';
import { ApiResponse, JobCreateRequest, JobStatusRequest } from '../types';
import jobService from '../services/jobService';
import uploadService from '../services/uploadService';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { validateAOI } from '../utils/validation';
import logger from '../utils/logger';

/**
 * Create a new processing job
 */
export const createJob = asyncHandler(async (req: JobCreateRequest, res: Response) => {
  // Check validation results
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw createError(`Validation failed: ${errors.array().map(e => e.msg).join(', ')}`, StatusCodes.BAD_REQUEST);
  }

  const { imageAId, imageBId, aoi } = req.body;

  // Validate that both images exist
  const imageA = uploadService.getUpload(imageAId);
  const imageB = uploadService.getUpload(imageBId);

  if (!imageA) {
    throw createError('Image A not found', StatusCodes.NOT_FOUND);
  }

  if (!imageB) {
    throw createError('Image B not found', StatusCodes.NOT_FOUND);
  }

  // Validate AOI bounds
  if (!validateAOI(aoi)) {
    throw createError('Invalid AOI bounds', StatusCodes.BAD_REQUEST);
  }

  logger.info(`Creating job for images ${imageAId} and ${imageBId}`);

  try {
    const jobId = await jobService.createJob({ imageAId, imageBId, aoi });

    const response: ApiResponse = {
      success: true,
      data: { jobId },
      message: 'Job created successfully',
    };

    res.status(StatusCodes.CREATED).json(response);
  } catch (error) {
    logger.error('Job creation failed:', error);
    throw createError((error as Error).message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
});

/**
 * Get job status and results
 */
export const getJobStatus = asyncHandler(async (req: JobStatusRequest, res: Response) => {
  const { jobId } = req.params;

  const job = jobService.getJob(jobId);
  if (!job) {
    throw createError('Job not found', StatusCodes.NOT_FOUND);
  }

  const response: ApiResponse = {
    success: true,
    data: {
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      error: job.error,
      outputs: job.outputs,
    },
  };

  res.json(response);
});

/**
 * Get all jobs
 */
export const getAllJobs = asyncHandler(async (req: any, res: Response) => {
  const jobs = jobService.getAllJobs();

  const response: ApiResponse = {
    success: true,
    data: jobs.map(job => ({
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      error: job.error,
      outputs: job.outputs,
    })),
  };

  res.json(response);
});
