/**
 * Frontend type definitions
 */

export interface UploadedImage {
  imageId: string;
  filename: string;
  originalName: string;
  size: number;
}

export interface AOI {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface Job {
  jobId: string;
  status: JobStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
  error?: string;
  outputs?: JobOutputs;
}

export interface JobOutputs {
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
  metadata?: {
    processingTime: number;
    alignmentOffset: {
      x: number;
      y: number;
    };
  };
}

export type JobStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AppState {
  // Images
  imageA: UploadedImage | null;
  imageB: UploadedImage | null;
  
  // AOI
  aoi: AOI | null;
  
  // Job
  currentJob: Job | null;
  
  // UI State
  isUploading: boolean;
  isProcessing: boolean;
  showProcessedOutputs: boolean;
  
  // Actions
  setImageA: (image: UploadedImage | null) => void;
  setImageB: (image: UploadedImage | null) => void;
  setAOI: (aoi: AOI | null) => void;
  setCurrentJob: (job: Job | null) => void;
  setIsUploading: (uploading: boolean) => void;
  setIsProcessing: (processing: boolean) => void;
  setShowProcessedOutputs: (show: boolean) => void;
  reset: () => void;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface GeoRasterLayer {
  addTo: (map: any) => void;
  remove: () => void;
}
