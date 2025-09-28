/**
 * Application configuration management
 */

import { AppConfig } from '../types';

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '8080', 10),
  uploadDir: process.env.UPLOAD_DIR || '/data/uploads',
  outputDir: process.env.OUTPUT_DIR || '/data/outputs',
  workerScript: process.env.WORKER_SCRIPT || '/app/worker/worker.py',
  maxFileSize: 150 * 1024 * 1024, // 150MB
  allowedMimeTypes: [
    'image/tiff',
    'image/tif',
    'application/octet-stream', // Some GeoTIFFs may be detected as this
  ],
};

export const validateConfig = (): void => {
  const requiredEnvVars = ['UPLOAD_DIR', 'OUTPUT_DIR'];
  
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`Required environment variable ${envVar} is not set`);
    }
  }
};

export default config;
