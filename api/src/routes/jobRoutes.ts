/**
 * Job routes - processing job endpoints
 */

import { Router } from 'express';
import { validateJobRequest, validateJobId } from '../utils/validation';
import { createJob, getJobStatus, getAllJobs } from '../controllers/jobController';

const router = Router();

/**
 * POST /api/jobs
 * Create a new processing job
 */
router.post('/', validateJobRequest, createJob);

/**
 * GET /api/jobs/:jobId
 * Get job status and results
 */
router.get('/:jobId', validateJobId, getJobStatus);

/**
 * GET /api/jobs
 * Get all jobs
 */
router.get('/', getAllJobs);

export default router;
