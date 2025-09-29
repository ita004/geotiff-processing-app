/**
 * Job management service
 */

import { spawn, ChildProcess } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import { Job, JobRequest, JobStatus, AOI } from '../types';

const generateId = (): string => {
  return randomBytes(8).toString('hex');
};

/**
 * Job outputs interface
 */
interface JobOutputs {
  imageAUrl: string;
  imageBUrl: string;
  previewAUrl?: string;
  previewBUrl?: string;
  previewABounds?: {
    left: number;
    bottom: number;
    right: number;
    top: number;
  };
  previewBBounds?: {
    left: number;
    bottom: number;
    right: number;
    top: number;
  };
}

import config from '../config';
import logger from '../utils/logger';

class JobService {
  private jobs: Map<string, Job> = new Map();
  private jobsFilePath: string;

  constructor() {
    this.jobsFilePath = path.join(config.outputDir, 'jobs.json');
    this.loadJobs();
  }

  /**
   * Load jobs from persistent storage
   */
  private async loadJobs(): Promise<void> {
    try {
      const data = await fs.readFile(this.jobsFilePath, 'utf-8');
      const jobsArray: Job[] = JSON.parse(data);
      
      jobsArray.forEach(job => {
        // Convert date strings back to Date objects
        job.createdAt = new Date(job.createdAt);
        job.updatedAt = new Date(job.updatedAt);
        this.jobs.set(job.jobId, job);
      });
      
      logger.info(`Loaded ${jobsArray.length} jobs from storage`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        logger.error('Failed to load jobs:', error);
      }
    }
  }

  /**
   * Save jobs to persistent storage
   */
  private async saveJobs(): Promise<void> {
    try {
      const jobsArray = Array.from(this.jobs.values());
      await fs.writeFile(this.jobsFilePath, JSON.stringify(jobsArray, null, 2));
    } catch (error) {
      logger.error('Failed to save jobs:', error);
    }
  }

  /**
   * Create a new processing job
   */
  async createJob(request: JobRequest): Promise<string> {
    const jobId = generateId();
    const now = new Date();

    const job: Job = {
      jobId,
      imageAId: request.imageAId,
      imageBId: request.imageBId,
      aoi: request.aoi,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      progress: 0,
    };

    this.jobs.set(jobId, job);
    await this.saveJobs();

    logger.info(`Created job ${jobId}`);

    // Start processing asynchronously
    this.processJob(jobId).catch(error => {
      logger.error(`Job ${jobId} processing failed:`, error);
      this.updateJobStatus(jobId, 'failed', 0, error.message);
    });

    return jobId;
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): Job | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Get all jobs
   */
  getAllJobs(): Job[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Update job status
   */
  private async updateJobStatus(
    jobId: string,
    status: JobStatus,
    progress: number,
    error?: string
  ): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) return;

    job.status = status;
    job.progress = progress;
    job.updatedAt = new Date();
    
    if (error) {
      job.error = error;
    }

    this.jobs.set(jobId, job);
    await this.saveJobs();

    logger.info(`Job ${jobId} status updated: ${status} (${progress}%)`);
  }

  /**
   * Process a job using the Python worker
   */
  private async processJob(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    await this.updateJobStatus(jobId, 'running', 10);

    // Create output directory for this job
    const outputDir = path.join(config.outputDir, jobId);
    await fs.mkdir(outputDir, { recursive: true });

    // Prepare worker arguments
    const imageAPath = path.join(config.uploadDir, `${job.imageAId}.tif`);
    const imageBPath = path.join(config.uploadDir, `${job.imageBId}.tif`);
    const aoiString = this.formatAOI(job.aoi);

    // Get Python binary and worker script path from environment variables
    const pythonBin = process.env.PYTHON_BIN || path.resolve(process.cwd(), '../worker/venv/bin/python');
    const workerScript = process.env.WORKER_SCRIPT || path.resolve(process.cwd(), '../worker/worker.py');
    
    // Build args array for direct Python execution
    const command = pythonBin;
    const args = [
      workerScript,
      '--image_a', imageAPath,
      '--image_b', imageBPath,
      '--aoi', aoiString,
      '--out_dir', outputDir,
    ];
    
    logger.info(`Starting worker for job ${jobId} with direct Python execution:`, { command, args });
    
    return this.spawnWorkerProcess(job, jobId, command, args);
  }

  /**
   * Spawn worker process and handle its output
   */
  private spawnWorkerProcess(job: Job, jobId: string, command: string, args: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      const worker: ChildProcess = spawn(command, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      if (worker.pid) {
        job.workerPid = worker.pid;
      }

      let stdout = '';
      let stderr = '';

      worker.stdout?.on('data', (data) => {
        stdout += data.toString();
        // Parse progress if worker outputs it
        const progressMatch = stdout.match(/Progress: (\d+)%/);
        if (progressMatch) {
          const progress = parseInt(progressMatch[1], 10);
          this.updateJobStatus(jobId, 'running', Math.max(10, progress));
        }
      });

      worker.stderr?.on('data', (data) => {
        stderr += data.toString();
        logger.warn(`Worker stderr for job ${jobId}:`, { stderr });
      });

      worker.on('close', async (code) => {
        if (code === 0) {
          // Success
          this.updateJobStatus(jobId, 'completed', 100);
          
          // Always check for output files and generate proper browser-accessible URLs
          const outputs = await this.checkOutputs(jobId);
          if (outputs) {
            job.outputs = outputs;
          }
          
          resolve();
        } else {
          // Failure
          this.updateJobStatus(jobId, 'failed', 0);
          const error = stderr || `Worker exited with code ${code}`;
          logger.error(`Job ${jobId} processing failed: ${error}`);
          this.updateJobError(jobId, error);
          reject(new Error(error));
        }
      });

      worker.on('error', (err) => {
        this.updateJobStatus(jobId, 'failed', 0);
        logger.error(`Job ${jobId} processing failed: ${err.message}`, { stack: err.stack });
        this.updateJobError(jobId, err.message);
        reject(err);
      });
    });
  }

  /**
   * Format AOI for worker command line
   */
  private formatAOI(aoi: AOI): string {
    return `north=${aoi.north};south=${aoi.south};east=${aoi.east};west=${aoi.west}`;
  }

  /**
   * Parse output paths from worker stdout
   */
  private parseOutputPaths(stdout: string, jobId: string): JobOutputs | null {
    try {
      // Try to find JSON output in stdout
      const jsonMatch = stdout.match(/OUTPUT_JSON:(.*?)END_OUTPUT_JSON/s);
      if (jsonMatch && jsonMatch[1]) {
        return JSON.parse(jsonMatch[1]);
      }
      
      // Get base URL for browser access
      // In Docker, we need to use the host's address to access the API
      const baseUrl = process.env.API_PUBLIC_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8080');
      
      // Fallback to default paths - use /outputs for direct browser access
      return {
        imageAUrl: `${baseUrl}/outputs/${jobId}/A_clipped.tif`,
        imageBUrl: `${baseUrl}/outputs/${jobId}/B_clipped_aligned.tif`,
        previewAUrl: `${baseUrl}/outputs/${jobId}/A_clipped_preview.png`,
        previewBUrl: `${baseUrl}/outputs/${jobId}/B_aligned_preview.png`,
        previewABounds: { left: -180, bottom: -90, right: 180, top: 90 },
        previewBBounds: { left: -180, bottom: -90, right: 180, top: 90 }
      };
    } catch (error) {
      logger.error(`Failed to parse output paths: ${error}`);
      return null;
    }
  }

  /**
   * Update job error message
   */
  private updateJobError(jobId: string, error: string): void {
    const job = this.jobs.get(jobId);
    if (job) {
      job.error = error;
      this.updateJobStatus(jobId, 'failed', 0);
    }
  }

  /**
   * Check if output files exist and return URLs
   */
  private async checkOutputs(jobId: string) {
    const outputDir = path.join(config.outputDir, jobId);
    const imageAPath = path.join(outputDir, 'A_clipped.tif');
    const imageBPath = path.join(outputDir, 'B_clipped_aligned.tif');
    const previewAPath = path.join(outputDir, 'A_clipped_preview.png');
    const previewBPath = path.join(outputDir, 'B_aligned_preview.png');
    const metadataPath = path.join(outputDir, 'processing_metadata.json');

    try {
      await fs.access(imageAPath);
      await fs.access(imageBPath);

      // Get base URL for browser access
      // In Docker, we need to use the host's address to access the API
      const baseUrl = process.env.API_PUBLIC_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8080');
      
      const outputs: any = {
        imageAUrl: `${baseUrl}/outputs/${jobId}/A_clipped.tif`,
        imageBUrl: `${baseUrl}/outputs/${jobId}/B_clipped_aligned.tif`,
      };

      // Check for PNG previews
      try {
        await fs.access(previewAPath);
        outputs.previewAUrl = `${baseUrl}/outputs/${jobId}/A_clipped_preview.png`;
      } catch (e) {
        logger.debug(`Preview A not found for job ${jobId}`);
      }

      try {
        await fs.access(previewBPath);
        outputs.previewBUrl = `${baseUrl}/outputs/${jobId}/B_aligned_preview.png`;
      } catch (e) {
        logger.debug(`Preview B not found for job ${jobId}`);
      }

      // Check for metadata
      try {
        await fs.access(metadataPath);
        const metadataContent = await fs.readFile(metadataPath, 'utf-8');
        const metadata = JSON.parse(metadataContent);
        
        // Include preview bounds if available
        if (metadata.preview_a_bounds) {
          outputs.previewABounds = metadata.preview_a_bounds;
        }
        if (metadata.preview_b_bounds) {
          outputs.previewBBounds = metadata.preview_b_bounds;
        }
      } catch (e) {
        logger.debug(`Metadata not found for job ${jobId}`);
      }

      return outputs;
    } catch (error) {
      logger.error(`Output files not found for job ${jobId}:`, error);
      return null;
    }
  }
}

export default new JobService();
