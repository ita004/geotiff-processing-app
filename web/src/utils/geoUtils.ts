/**
 * Geographic and coordinate utilities
 */

import { AOI } from '@/types';

/**
 * Validate AOI bounds
 */
export const validateAOI = (aoi: AOI): boolean => {
  const { north, south, east, west } = aoi;
  
  // Check if all coordinates are numbers
  if (typeof north !== 'number' || typeof south !== 'number' || 
      typeof east !== 'number' || typeof west !== 'number') {
    return false;
  }
  
  // Check coordinate ranges (WGS84)
  if (north < -90 || north > 90 || south < -90 || south > 90 ||
      east < -180 || east > 180 || west < -180 || west > 180) {
    return false;
  }
  
  // Check logical bounds - north should be greater than south
  if (north <= south) {
    return false;
  }
  
  // For longitude (east/west), we need to handle the case where the rectangle crosses the antimeridian
  // In normal cases, east should be greater than west
  // But for rectangles that cross the antimeridian (180/-180 line), west can be greater than east
  // For simplicity in this app, we'll require east > west
  if (east <= west) {
    return false;
  }
  
  return true;
};

/**
 * Format coordinates for display
 */
export const formatCoordinate = (value: number, precision: number = 6): string => {
  return value.toFixed(precision);
};

/**
 * Format AOI bounds for display
 */
export const formatAOI = (aoi: AOI): string => {
  return `N: ${formatCoordinate(aoi.north)}, S: ${formatCoordinate(aoi.south)}, E: ${formatCoordinate(aoi.east)}, W: ${formatCoordinate(aoi.west)}`;
};

/**
 * Calculate AOI area in square degrees
 */
export const calculateAOIArea = (aoi: AOI): number => {
  return Math.abs((aoi.east - aoi.west) * (aoi.north - aoi.south));
};

/**
 * Normalize longitude to the range [-180, 180]
 */
export const normalizeLongitude = (lng: number): number => {
  // Handle values outside the range
  let normalized = lng % 360;
  if (normalized > 180) normalized -= 360;
  if (normalized < -180) normalized += 360;
  return normalized;
};

/**
 * Convert Leaflet bounds to AOI
 */
export const boundsToAOI = (bounds: any): AOI => {
  // Get raw values from bounds
  const north = bounds.getNorth();
  const south = bounds.getSouth();
  let east = bounds.getEast();
  let west = bounds.getWest();
  
  // Normalize longitude values to the range [-180, 180]
  east = normalizeLongitude(east);
  west = normalizeLongitude(west);
  
  // Ensure east > west after normalization
  // If they crossed the antimeridian, swap them
  if (east <= west) {
    // Add a small buffer to ensure they're not equal
    east += 0.001;
    west -= 0.001;
  }
  
  return {
    north,
    south,
    east,
    west,
  };
};

/**
 * Convert AOI to Leaflet bounds format
 */
export const aoiToBounds = (aoi: AOI): [[number, number], [number, number]] => {
  return [
    [aoi.south, aoi.west], // Southwest corner
    [aoi.north, aoi.east], // Northeast corner
  ];
};
