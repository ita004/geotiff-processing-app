/**
 * Toggle component for switching between original and processed outputs
 */

import React from 'react';
import { useAppStore } from '@/hooks/useAppStore';

interface ProcessedOutputsToggleProps {
  className?: string;
}

export const ProcessedOutputsToggle: React.FC<ProcessedOutputsToggleProps> = ({ className = '' }) => {
  const { currentJob, showProcessedOutputs, setShowProcessedOutputs } = useAppStore();

  const canShowProcessedOutputs = currentJob?.status === 'completed' && currentJob.outputs;

  if (!canShowProcessedOutputs) {
    return null;
  }

  return (
    <div className={`bg-white rounded-lg shadow-md p-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-gray-800">
            View Mode
          </h3>
          <p className="text-xs text-gray-600">
            Toggle between original and processed images
          </p>
        </div>
        
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={showProcessedOutputs}
            onChange={(e) => setShowProcessedOutputs(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
          <span className="ml-3 text-sm font-medium text-gray-700">
            {showProcessedOutputs ? 'Processed' : 'Original'}
          </span>
        </label>
      </div>
      
      {showProcessedOutputs && (
        <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-700">
          ✓ Showing clipped and aligned images
        </div>
      )}
    </div>
  );
};
