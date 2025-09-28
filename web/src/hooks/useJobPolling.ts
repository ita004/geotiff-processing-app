/**
 * Custom hook for polling job status
 */

import { useEffect, useRef } from 'react';
import { useAppStore } from './useAppStore';
import { apiService } from '@/services/api';

export const useJobPolling = () => {
  const { currentJob, setCurrentJob, setIsProcessing } = useAppStore();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!currentJob || currentJob.status === 'completed' || currentJob.status === 'failed') {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Start polling
    intervalRef.current = setInterval(async () => {
      try {
        const updatedJob = await apiService.getJobStatus(currentJob.jobId);
        setCurrentJob(updatedJob);

        // Stop processing state when job is done
        if (updatedJob.status === 'completed' || updatedJob.status === 'failed') {
          setIsProcessing(false);
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        }
      } catch (error) {
        console.error('Failed to poll job status:', error);
      }
    }, 2000); // Poll every 2 seconds

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [currentJob, setCurrentJob, setIsProcessing]);

  return { isPolling: intervalRef.current !== null };
};
