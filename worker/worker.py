#!/usr/bin/env python3
"""
Main CLI worker script for GeoTIFF processing
Handles clipping and alignment of satellite imagery
"""

import os
import sys
import click
from typing import Dict, Any
import json

# Add src directory to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from src.utils.logging import setup_logger, log_progress
from src.utils.validation import validate_geotiff_file, validate_aoi_bounds, validate_output_directory
from src.processors.geotiff_processor import GeoTIFFProcessor

@click.command()
@click.option('--image_a', required=True, help='Path to Image A (reference GeoTIFF)')
@click.option('--image_b', required=True, help='Path to Image B (target GeoTIFF to align)')
@click.option('--aoi', required=True, help='AOI bounds in format: north=N;south=S;east=E;west=W')
@click.option('--out_dir', required=True, help='Output directory for processed images')
@click.option('--log_level', default='INFO', help='Logging level (DEBUG, INFO, WARNING, ERROR)')
def main(image_a: str, image_b: str, aoi: str, out_dir: str, log_level: str):
    """
    Process GeoTIFF image pair: clip to AOI and align Image B to Image A
    
    This worker performs the following operations:
    1. Validates input files and parameters
    2. Clips both images to the specified Area of Interest (AOI)
    3. Aligns Image B to Image A using phase cross-correlation
    4. Saves the processed results as GeoTIFF files
    
    Example:
        python worker.py \\
            --image_a /data/uploads/imageA.tif \\
            --image_b /data/uploads/imageB.tif \\
            --aoi "north=40.7829;south=40.7489;east=-73.9441;west=-73.9927" \\
            --out_dir /data/outputs/job123
    """
    
    # Set up logging
    logger = setup_logger('geotiff_worker', log_level)
    logger.info("Starting GeoTIFF processing worker")
    
    try:
        # Parse AOI bounds
        aoi_bounds = parse_aoi_string(aoi)
        logger.info(f"Parsed AOI bounds: {aoi_bounds}")
        
        # Validate inputs
        log_progress(logger, 5, "Validating inputs")
        
        # Validate Image A
        is_valid, error_msg = validate_geotiff_file(image_a)
        if not is_valid:
            logger.error(f"Invalid Image A: {error_msg}")
            sys.exit(1)
        
        # Validate Image B  
        is_valid, error_msg = validate_geotiff_file(image_b)
        if not is_valid:
            logger.error(f"Invalid Image B: {error_msg}")
            sys.exit(1)
        
        # Validate AOI bounds
        is_valid, error_msg = validate_aoi_bounds(aoi_bounds)
        if not is_valid:
            logger.error(f"Invalid AOI bounds: {error_msg}")
            sys.exit(1)
        
        # Validate output directory
        is_valid, error_msg = validate_output_directory(out_dir)
        if not is_valid:
            logger.error(f"Invalid output directory: {error_msg}")
            sys.exit(1)
        
        log_progress(logger, 10, "Input validation completed")
        
        # Initialize processor
        processor = GeoTIFFProcessor(logger)
        
        # Define progress callback
        def progress_callback(progress: int, message: str = ""):
            log_progress(logger, progress, message)
        
        # Process the image pair
        logger.info("Starting image processing pipeline")
        success, results = processor.process_image_pair(
            image_a, 
            image_b, 
            aoi_bounds, 
            out_dir,
            progress_callback
        )
        
        if not success:
            logger.error("Image processing pipeline failed")
            sys.exit(1)
        
        # Save processing metadata
        metadata_path = os.path.join(out_dir, 'processing_metadata.json')
        with open(metadata_path, 'w') as f:
            json.dump(results, f, indent=2, default=str)
        
        logger.info(f"Processing completed successfully. Results saved to: {out_dir}")
        logger.info(f"Processing steps: {', '.join(results['processing_steps'])}")
        
        if results.get('alignment_metadata'):
            alignment = results['alignment_metadata']
            logger.info(f"Alignment offset: ({alignment['pixel_shift_x']:.2f}, {alignment['pixel_shift_y']:.2f}) pixels")
            logger.info(f"Geographic offset: ({alignment['geo_shift_x']:.6f}, {alignment['geo_shift_y']:.6f}) degrees")
            logger.info(f"Correlation error: {alignment['correlation_error']:.6f}")
        
    except KeyboardInterrupt:
        logger.warning("Processing interrupted by user")
        sys.exit(130)
    except Exception as e:
        logger.error(f"Unexpected error: {str(e)}", exc_info=True)
        sys.exit(1)

def parse_aoi_string(aoi_string: str) -> Dict[str, float]:
    """
    Parse AOI string format: north=N;south=S;east=E;west=W
    
    Args:
        aoi_string: AOI bounds string
    
    Returns:
        Dictionary with parsed bounds
    
    Raises:
        ValueError: If string format is invalid
    """
    try:
        bounds = {}
        pairs = aoi_string.split(';')
        
        for pair in pairs:
            key, value = pair.split('=')
            bounds[key.strip()] = float(value.strip())
        
        # Verify all required keys are present
        required_keys = ['north', 'south', 'east', 'west']
        for key in required_keys:
            if key not in bounds:
                raise ValueError(f"Missing required AOI parameter: {key}")
        
        return bounds
        
    except (ValueError, AttributeError) as e:
        raise ValueError(f"Invalid AOI format. Expected: north=N;south=S;east=E;west=W. Got: {aoi_string}") from e

if __name__ == '__main__':
    main()
