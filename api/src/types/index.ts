/**
 * Core type definitions for the Map App API
 */

export interface UploadedImage {
  imageId: string;
  filename: string;
  originalName: string;
  size: number;
  mimetype: string;
  uploadedAt: Date;
  path: string;
}

export interface AOI {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface JobRequest {
  imageAId: string;
  imageBId: string;
  aoi: AOI;
}

export interface JobResponse {
  jobId: string;
  status: JobStatus;
  createdAt: Date;
  updatedAt: Date;
  progress?: number;
  error?: string;
  outputs?: JobOutputs;
}

export interface JobOutputs {
  imageAUrl: string;
  imageBUrl: string;
  metadata?: {
    processingTime: number;
    alignmentOffset: {
      x: number;
      y: number;
    };
  };
}

export type JobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface Job {
  jobId: string;
  imageAId: string;
  imageBId: string;
  aoi: AOI;
  status: JobStatus;
  createdAt: Date;
  updatedAt: Date;
  progress: number;
  error?: string;
  outputs?: JobOutputs;
  workerPid?: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

export interface AppConfig {
  port: number;
  uploadDir: string;
  outputDir: string;
  workerScript: string;
  maxFileSize: number;
  allowedMimeTypes: string[];
}

// Express Request extensions
export interface UploadRequest extends Express.Request {
  file?: Express.Multer.File;
}

export interface JobCreateRequest extends Express.Request {
  body: JobRequest;
}

export interface JobStatusRequest extends Express.Request {
  params: {
    jobId: string;
  };
}
