/**
 * File upload management service
 */

import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';

const generateId = (): string => {
  return randomBytes(8).toString('hex');
};
import { UploadedImage } from '../types';
import config from '../config';
import logger from '../utils/logger';
import { isValidGeoTIFF } from '../utils/validation';

class UploadService {
  private uploads: Map<string, UploadedImage> = new Map();
  private uploadsFilePath: string;

  constructor() {
    this.uploadsFilePath = path.join(config.uploadDir, 'uploads.json');
    this.loadUploads();
  }

  /**
   * Load uploads from persistent storage
   */
  private async loadUploads(): Promise<void> {
    try {
      const data = await fs.readFile(this.uploadsFilePath, 'utf-8');
      const uploadsArray: UploadedImage[] = JSON.parse(data);
      
      uploadsArray.forEach(upload => {
        // Convert date strings back to Date objects
        upload.uploadedAt = new Date(upload.uploadedAt);
        this.uploads.set(upload.imageId, upload);
      });
      
      logger.info(`Loaded ${uploadsArray.length} uploads from storage`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        logger.error('Failed to load uploads:', error);
      }
    }
  }

  /**
   * Save uploads to persistent storage
   */
  private async saveUploads(): Promise<void> {
    try {
      const uploadsArray = Array.from(this.uploads.values());
      await fs.writeFile(this.uploadsFilePath, JSON.stringify(uploadsArray, null, 2));
    } catch (error) {
      logger.error('Failed to save uploads:', error);
    }
  }

  /**
   * Process uploaded file and store metadata
   */
  async processUpload(file: Express.Multer.File): Promise<UploadedImage> {
    // Validate file type
    if (!isValidGeoTIFF(file)) {
      throw new Error('Invalid file type. Only GeoTIFF files are allowed.');
    }

    // Validate file size
    if (file.size > config.maxFileSize) {
      throw new Error(`File size exceeds maximum allowed size of ${config.maxFileSize / (1024 * 1024)}MB`);
    }

    const imageId = generateId();
    const filename = `${imageId}.tif`;
    const targetPath = path.join(config.uploadDir, filename);

    try {
      // Move file to permanent location
      await fs.rename(file.path, targetPath);

      const uploadedImage: UploadedImage = {
        imageId,
        filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        uploadedAt: new Date(),
        path: targetPath,
      };

      this.uploads.set(imageId, uploadedImage);
      await this.saveUploads();

      logger.info(`File uploaded successfully: ${filename} (${file.size} bytes)`);
      
      return uploadedImage;
    } catch (error) {
      logger.error('Failed to process upload:', error);
      throw new Error('Failed to save uploaded file');
    }
  }

  /**
   * Get uploaded image by ID
   */
  getUpload(imageId: string): UploadedImage | undefined {
    return this.uploads.get(imageId);
  }

  /**
   * Get all uploads
   */
  getAllUploads(): UploadedImage[] {
    return Array.from(this.uploads.values());
  }

  /**
   * Delete uploaded file and metadata
   */
  async deleteUpload(imageId: string): Promise<boolean> {
    const upload = this.uploads.get(imageId);
    if (!upload) {
      return false;
    }

    try {
      // Delete physical file
      await fs.unlink(upload.path);
      
      // Remove from memory and storage
      this.uploads.delete(imageId);
      await this.saveUploads();

      logger.info(`Upload deleted: ${imageId}`);
      return true;
    } catch (error) {
      logger.error(`Failed to delete upload ${imageId}:`, error);
      return false;
    }
  }

  /**
   * Cleanup old uploads (older than specified days)
   */
  async cleanupOldUploads(daysOld: number = 7): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    let deletedCount = 0;
    const uploadsToDelete: string[] = [];

    this.uploads.forEach((upload, imageId) => {
      if (upload.uploadedAt < cutoffDate) {
        uploadsToDelete.push(imageId);
      }
    });

    for (const imageId of uploadsToDelete) {
      const deleted = await this.deleteUpload(imageId);
      if (deleted) {
        deletedCount++;
      }
    }

    logger.info(`Cleaned up ${deletedCount} old uploads`);
    return deletedCount;
  }
}

export default new UploadService();
