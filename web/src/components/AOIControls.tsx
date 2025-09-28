/**
 * AOI (Area of Interest) controls component
 */

import React, { useState } from 'react';
import { useAppStore } from '@/hooks/useAppStore';
import { apiService } from '@/services/api';
import { formatAOI, validateAOI, calculateAOIArea } from '@/utils/geoUtils';

interface AOIControlsProps {
  className?: string;
}

export const AOIControls: React.FC<AOIControlsProps> = ({ className = '' }) => {
  const {
    imageA,
    imageB,
    aoi,
    setAOI,
    currentJob,
    setCurrentJob,
    isProcessing,
    setIsProcessing,
  } = useAppStore();

  const [error, setError] = useState<string | null>(null);

  const canProcess = imageA && imageB && aoi && !isProcessing;

  const handleResetAOI = () => {
    setAOI(null);
    setError(null);
  };

  const handleProcessAOI = async () => {
    if (!canProcess || !aoi) return;

    if (!validateAOI(aoi)) {
      setError('Invalid AOI bounds');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const jobId = await apiService.createJob(imageA!.imageId, imageB!.imageId, aoi);
      
      // Get initial job status
      const job = await apiService.getJobStatus(jobId);
      setCurrentJob(job);
    } catch (error) {
      setError((error as Error).message);
      setIsProcessing(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'text-yellow-600 bg-yellow-100';
      case 'running':
        return 'text-blue-600 bg-blue-100';
      case 'completed':
        return 'text-green-600 bg-green-100';
      case 'failed':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      <h2 className="text-xl font-semibold text-gray-800 mb-4">
        Area of Interest (AOI)
      </h2>

      {error && (
        <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
          {error}
        </div>
      )}

      {/* AOI Information */}
      {aoi ? (
        <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
          <h3 className="text-sm font-medium text-blue-800 mb-2">
            Selected AOI Bounds
          </h3>
          <p className="text-sm text-blue-700 font-mono">
            {formatAOI(aoi)}
          </p>
          <p className="text-xs text-blue-600 mt-1">
            Area: {calculateAOIArea(aoi).toFixed(6)} sq. degrees
          </p>
        </div>
      ) : (
        <div className="mb-4 p-4 bg-gray-50 border border-gray-200 rounded-md">
          <p className="text-sm text-gray-600">
            Draw a rectangle on the map to define your Area of Interest
          </p>
        </div>
      )}

      {/* Job Status */}
      {currentJob && (
        <div className="mb-4 p-4 bg-gray-50 border border-gray-200 rounded-md">
          <h3 className="text-sm font-medium text-gray-800 mb-2">
            Processing Status
          </h3>
          <div className="flex items-center justify-between">
            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(currentJob.status)}`}>
              {currentJob.status.toUpperCase()}
            </span>
            <span className="text-sm text-gray-600">
              {currentJob.progress}%
            </span>
          </div>
          
          {currentJob.status === 'running' && (
            <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${currentJob.progress}%` }}
              ></div>
            </div>
          )}

          {currentJob.error && (
            <p className="mt-2 text-sm text-red-600">
              Error: {currentJob.error}
            </p>
          )}

          {currentJob.outputs && (
            <div className="mt-2 text-sm text-green-600">
              ✓ Processing completed successfully
            </div>
          )}
        </div>
      )}

      {/* Control Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleResetAOI}
          disabled={!aoi || isProcessing}
          className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Reset AOI
        </button>

        <button
          onClick={handleProcessAOI}
          disabled={!canProcess}
          className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? (
            <span className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Processing...
            </span>
          ) : (
            'Process AOI'
          )}
        </button>
      </div>

      {/* Requirements */}
      <div className="mt-4 text-xs text-gray-500">
        <p>Requirements for processing:</p>
        <ul className="mt-1 space-y-1">
          <li className={imageA ? 'text-green-600' : 'text-gray-500'}>
            {imageA ? '✓' : '○'} Image A uploaded
          </li>
          <li className={imageB ? 'text-green-600' : 'text-gray-500'}>
            {imageB ? '✓' : '○'} Image B uploaded
          </li>
          <li className={aoi ? 'text-green-600' : 'text-gray-500'}>
            {aoi ? '✓' : '○'} AOI defined
          </li>
        </ul>
      </div>
    </div>
  );
};
