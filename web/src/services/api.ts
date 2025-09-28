/**
 * API service layer for communicating with the backend
 */

import axios, { AxiosResponse } from 'axios';
import { UploadedImage, Job, AOI, ApiResponse } from '@/types';

const API_BASE_URL = '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for logging
apiClient.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    if (!response.data.success) {
      throw new Error(response.data.error || 'API request failed');
    }
    return response;
  },
  (error) => {
    console.error('API Response Error:', error);
    
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    } else if (error.message) {
      throw new Error(error.message);
    } else {
      throw new Error('Network error occurred');
    }
  }
);

export const apiService = {
  /**
   * Upload a GeoTIFF file
   */
  async uploadFile(file: File): Promise<UploadedImage> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<ApiResponse<UploadedImage>>('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 120000, // 2 minutes for large files
    });

    return response.data.data!;
  },

  /**
   * Get upload information by ID
   */
  async getUpload(imageId: string): Promise<UploadedImage> {
    const response = await apiClient.get<ApiResponse<UploadedImage>>(`/upload/${imageId}`);
    return response.data.data!;
  },

  /**
   * Create a new processing job
   */
  async createJob(imageAId: string, imageBId: string, aoi: AOI): Promise<string> {
    const response = await apiClient.post<ApiResponse<{ jobId: string }>>('/jobs', {
      imageAId,
      imageBId,
      aoi,
    });

    return response.data.data!.jobId;
  },

  /**
   * Get job status and results
   */
  async getJobStatus(jobId: string): Promise<Job> {
    const response = await apiClient.get<ApiResponse<Job>>(`/jobs/${jobId}`);
    return response.data.data!;
  },

  /**
   * Get all jobs
   */
  async getAllJobs(): Promise<Job[]> {
    const response = await apiClient.get<ApiResponse<Job[]>>('/jobs');
    return response.data.data!;
  },

  /**
   * Health check
   */
  async healthCheck(): Promise<any> {
    const response = await apiClient.get('/health');
    return response.data;
  },
};

export default apiService;
