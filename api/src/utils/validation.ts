/**
 * Input validation utilities
 */

import { body, param, ValidationChain } from 'express-validator';
import { AOI } from '../types';

/**
 * Validates AOI bounds
 */
export const validateAOI = (aoi: AOI): boolean => {
  const { north, south, east, west } = aoi;
  
  // Check if all coordinates are numbers
  if (typeof north !== 'number' || typeof south !== 'number' || 
      typeof east !== 'number' || typeof west !== 'number') {
    return false;
  }
  
  // Check coordinate ranges (assuming WGS84)
  if (north < -90 || north > 90 || south < -90 || south > 90 ||
      east < -180 || east > 180 || west < -180 || west > 180) {
    return false;
  }
  
  // Check logical bounds
  if (north <= south || east <= west) {
    return false;
  }
  
  return true;
};

/**
 * Express validator chains for job creation
 */
export const validateJobRequest: ValidationChain[] = [
  body('imageAId')
    .isString()
    .notEmpty()
    .withMessage('Image A ID is required'),
  
  body('imageBId')
    .isString()
    .notEmpty()
    .withMessage('Image B ID is required'),
  
  body('aoi.north')
    .isFloat({ min: -90, max: 90 })
    .withMessage('North coordinate must be between -90 and 90'),
  
  body('aoi.south')
    .isFloat({ min: -90, max: 90 })
    .withMessage('South coordinate must be between -90 and 90'),
  
  body('aoi.east')
    .isFloat({ min: -180, max: 180 })
    .withMessage('East coordinate must be between -180 and 180'),
  
  body('aoi.west')
    .isFloat({ min: -180, max: 180 })
    .withMessage('West coordinate must be between -180 and 180'),
];

/**
 * Express validator for job ID parameter
 */
export const validateJobId: ValidationChain[] = [
  param('jobId')
    .isString()
    .notEmpty()
    .withMessage('Job ID is required'),
];

/**
 * Validates GeoTIFF file
 */
export const isValidGeoTIFF = (file: Express.Multer.File): boolean => {
  const allowedMimeTypes = [
    'image/tiff',
    'image/tif',
    'application/octet-stream',
  ];
  
  const allowedExtensions = ['.tif', '.tiff'];
  
  const hasValidMimeType = allowedMimeTypes.includes(file.mimetype);
  const hasValidExtension = allowedExtensions.some(ext => 
    file.originalname.toLowerCase().endsWith(ext)
  );
  
  return hasValidMimeType || hasValidExtension;
};
