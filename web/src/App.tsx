/**
 * Main application component
 */

import React from 'react';
import { UploadPanel } from '@/components/UploadPanel';
import { AOIControls } from '@/components/AOIControls';
import { SplitViewMap } from '@/components/SplitViewMap';
import { ProcessedOutputsToggle } from '@/components/ProcessedOutputsToggle';
import { useJobPolling } from '@/hooks/useJobPolling';
import './App.css';

const App: React.FC = () => {
  // Start job polling when needed
  useJobPolling();

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">
            EO/SAR Split-View Map
          </h1>
          <div className="text-sm text-gray-500">
            GeoTIFF Processing & Alignment Tool
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <div className="w-80 bg-gray-50 border-r border-gray-200 overflow-y-auto">
          <div className="p-4 space-y-4">
            <UploadPanel />
            <AOIControls />
            <ProcessedOutputsToggle />
          </div>
        </div>

        {/* Map Area */}
        <div className="flex-1 relative">
          <SplitViewMap />
        </div>
      </div>
    </div>
  );
};

export default App;
