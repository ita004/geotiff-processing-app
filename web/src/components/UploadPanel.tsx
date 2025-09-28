/**
 * Upload panel component for GeoTIFF file uploads
 */

import React, { useCallback, useState } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { apiService } from '@/services/api';

interface UploadPanelProps {
  className?: string;
}

export const UploadPanel: React.FC<UploadPanelProps> = ({ className = '' }) => {
  const {
    imageA,
    imageB,
    setImageA,
    setImageB,
    isUploading,
    setIsUploading,
  } = useAppStore();

  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileUpload = useCallback(async (file: File, isImageA: boolean) => {
    if (!file) return;

    // Validate file type
    const validExtensions = ['.tif', '.tiff'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    
    if (!validExtensions.includes(fileExtension)) {
      setUploadError('Please select a valid GeoTIFF file (.tif or .tiff)');
      return;
    }

    // Validate file size (150MB limit)
    const maxSize = 150 * 1024 * 1024;
    if (file.size > maxSize) {
      setUploadError('File size exceeds 150MB limit');
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const uploadedImage = await apiService.uploadFile(file);
      
      if (isImageA) {
        setImageA(uploadedImage);
      } else {
        setImageB(uploadedImage);
      }
    } catch (error) {
      setUploadError((error as Error).message);
    } finally {
      setIsUploading(false);
    }
  }, [setImageA, setImageB, setIsUploading]);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      <h2 className="text-xl font-semibold text-gray-800 mb-4">
        Upload GeoTIFF Images
      </h2>

      {uploadError && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {uploadError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Image A Upload */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">
            Image A (Left Panel)
          </label>
          
          <div className="relative">
            <input
              type="file"
              accept=".tif,.tiff,image/tiff"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file, true);
              }}
              disabled={isUploading}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50"
            />
          </div>

          {imageA && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md">
              <p className="text-sm font-medium text-green-800">
                {imageA.originalName}
              </p>
              <p className="text-xs text-green-600">
                {formatFileSize(imageA.size)}
              </p>
            </div>
          )}
        </div>

        {/* Image B Upload */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">
            Image B (Right Panel)
          </label>
          
          <div className="relative">
            <input
              type="file"
              accept=".tif,.tiff,image/tiff"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file, false);
              }}
              disabled={isUploading}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50"
            />
          </div>

          {imageB && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-md">
              <p className="text-sm font-medium text-green-800">
                {imageB.originalName}
              </p>
              <p className="text-xs text-green-600">
                {formatFileSize(imageB.size)}
              </p>
            </div>
          )}
        </div>
      </div>

      {isUploading && (
        <div className="mt-4 flex items-center justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
          <span className="ml-2 text-sm text-gray-600">Uploading...</span>
        </div>
      )}

      <div className="mt-4 text-xs text-gray-500">
        <p>• Supported formats: GeoTIFF (.tif, .tiff)</p>
        <p>• Maximum file size: 150MB</p>
        <p>• Both images are required before processing</p>
      </div>
    </div>
  );
};
