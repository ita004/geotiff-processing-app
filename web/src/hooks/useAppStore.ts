/**
 * Zustand store for application state management
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { AppState } from '@/types';

export const useAppStore = create<AppState>()(
  devtools(
    (set) => ({
      // Initial state
      imageA: null,
      imageB: null,
      aoi: null,
      currentJob: null,
      isUploading: false,
      isProcessing: false,
      showProcessedOutputs: false,

      // Actions
      setImageA: (image) => set({ imageA: image }),
      setImageB: (image) => set({ imageB: image }),
      setAOI: (aoi) => set({ aoi }),
      setCurrentJob: (job) => set({ currentJob: job }),
      setIsUploading: (uploading) => set({ isUploading: uploading }),
      setIsProcessing: (processing) => set({ isProcessing: processing }),
      setShowProcessedOutputs: (show) => set({ showProcessedOutputs: show }),
      
      reset: () => set({
        imageA: null,
        imageB: null,
        aoi: null,
        currentJob: null,
        isUploading: false,
        isProcessing: false,
        showProcessedOutputs: false,
      }),
    }),
    {
      name: 'map-app-store',
    }
  )
);
