"""
Input validation utilities for the worker
"""

import os
from typing import Dict, Any, Tuple
import rasterio
from rasterio.errors import RasterioIOError

def validate_geotiff_file(file_path: str) -> Tuple[bool, str]:
    """
    Validate that a file is a readable GeoTIFF
    
    Args:
        file_path: Path to the GeoTIFF file
    
    Returns:
        Tuple of (is_valid, error_message)
    """
    if not os.path.exists(file_path):
        return False, f"File does not exist: {file_path}"
    
    if not os.path.isfile(file_path):
        return False, f"Path is not a file: {file_path}"
    
    try:
        with rasterio.open(file_path) as src:
            # Check if it has spatial reference
            if src.crs is None:
                return False, "GeoTIFF has no coordinate reference system"
            
            # Check if it has valid dimensions
            if src.width <= 0 or src.height <= 0:
                return False, "GeoTIFF has invalid dimensions"
            
            # Check if it has at least one band
            if src.count <= 0:
                return False, "GeoTIFF has no bands"
                
        return True, ""
        
    except RasterioIOError as e:
        return False, f"Cannot read GeoTIFF: {str(e)}"
    except Exception as e:
        return False, f"Unexpected error reading GeoTIFF: {str(e)}"

def validate_aoi_bounds(aoi_dict: Dict[str, float]) -> Tuple[bool, str]:
    """
    Validate AOI bounds dictionary
    
    Args:
        aoi_dict: Dictionary with north, south, east, west keys
    
    Returns:
        Tuple of (is_valid, error_message)
    """
    required_keys = ['north', 'south', 'east', 'west']
    
    # Check required keys
    for key in required_keys:
        if key not in aoi_dict:
            return False, f"Missing required AOI parameter: {key}"
    
    try:
        north = float(aoi_dict['north'])
        south = float(aoi_dict['south'])
        east = float(aoi_dict['east'])
        west = float(aoi_dict['west'])
    except (ValueError, TypeError):
        return False, "AOI coordinates must be numeric"
    
    # Validate coordinate ranges (WGS84)
    if not (-90 <= north <= 90) or not (-90 <= south <= 90):
        return False, "Latitude values must be between -90 and 90"
    
    if not (-180 <= east <= 180) or not (-180 <= west <= 180):
        return False, "Longitude values must be between -180 and 180"
    
    # Validate logical bounds
    if north <= south:
        return False, "North coordinate must be greater than south coordinate"
    
    if east <= west:
        return False, "East coordinate must be greater than west coordinate"
    
    return True, ""

def validate_output_directory(output_dir: str) -> Tuple[bool, str]:
    """
    Validate and ensure output directory exists
    
    Args:
        output_dir: Path to output directory
    
    Returns:
        Tuple of (is_valid, error_message)
    """
    try:
        os.makedirs(output_dir, exist_ok=True)
        
        # Check if directory is writable
        test_file = os.path.join(output_dir, '.write_test')
        try:
            with open(test_file, 'w') as f:
                f.write('test')
            os.remove(test_file)
        except (IOError, OSError):
            return False, f"Output directory is not writable: {output_dir}"
        
        return True, ""
        
    except (IOError, OSError) as e:
        return False, f"Cannot create output directory: {str(e)}"
