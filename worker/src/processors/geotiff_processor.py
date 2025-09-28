"""
Core GeoTIFF processing functions for clipping and alignment
"""

import os
from typing import Tuple, Dict, Any, Optional
import numpy as np
import rasterio
from rasterio.mask import mask
from rasterio.warp import calculate_default_transform, reproject, Resampling
from rasterio.windows import from_bounds
from rasterio.features import geometry_mask
from shapely.geometry import box
from skimage.registration import phase_cross_correlation
from skimage import img_as_float
import matplotlib.pyplot as plt
import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend
import logging

class GeoTIFFProcessor:
    """
    Handles GeoTIFF processing operations including clipping and alignment
    """
    
    def __init__(self, logger: Optional[logging.Logger] = None):
        self.logger = logger or logging.getLogger(__name__)
    
    def create_preview_png(self, tiff_path: str, output_dir: str, filename_prefix: str) -> Tuple[str, Dict[str, float]]:
        """
        Create a normalized PNG preview from a GeoTIFF for web display
        
        Args:
            tiff_path: Path to input GeoTIFF
            output_dir: Output directory for PNG
            filename_prefix: Prefix for output filename (e.g., 'A_clipped', 'B_aligned')
        
        Returns:
            Tuple of (png_path, bounds_dict)
        """
        try:
            png_path = os.path.join(output_dir, f"{filename_prefix}_preview.png")
            
            with rasterio.open(tiff_path) as src:
                # Read the first band
                arr = src.read(1).astype(np.float64)
                bounds = src.bounds
                
                # Handle nodata values
                if src.nodata is not None:
                    mask = (arr == src.nodata)
                else:
                    mask = np.isnan(arr)
                
                # Get valid pixels for statistics
                valid_pixels = arr[~mask]
                
                if len(valid_pixels) == 0:
                    self.logger.warning(f"No valid pixels found in {tiff_path}")
                    # Create a blank image
                    normalized = np.zeros_like(arr)
                else:
                    # Compute 2nd and 98th percentiles for robust stretching
                    p2, p98 = np.percentile(valid_pixels, [2, 98])
                    
                    self.logger.info(f"Image statistics - Min: {valid_pixels.min():.3f}, Max: {valid_pixels.max():.3f}, P2: {p2:.3f}, P98: {p98:.3f}")
                    
                    # Apply linear stretch
                    if p98 > p2:
                        normalized = np.clip((arr - p2) / (p98 - p2), 0, 1)
                    else:
                        # Handle case where p2 == p98 (constant values)
                        normalized = np.zeros_like(arr)
                
                # Set masked areas to 0
                normalized[mask] = 0
                
                # Convert to 8-bit
                img8 = (normalized * 255).astype(np.uint8)
                
                # Save as PNG using matplotlib
                plt.figure(figsize=(10, 10), dpi=100)
                plt.imshow(img8, cmap='gray', vmin=0, vmax=255)
                plt.axis('off')
                plt.tight_layout(pad=0)
                plt.savefig(png_path, bbox_inches='tight', pad_inches=0, dpi=100, facecolor='black')
                plt.close()
                
                bounds_dict = {
                    'left': bounds.left,
                    'bottom': bounds.bottom, 
                    'right': bounds.right,
                    'top': bounds.top
                }
                
                self.logger.info(f"Created PNG preview: {png_path}")
                return png_path, bounds_dict
                
        except Exception as e:
            self.logger.error(f"Failed to create PNG preview: {str(e)}")
            return None, None
    
    def clip_to_aoi(self, input_path: str, output_path: str, aoi_bounds: Dict[str, float]) -> bool:
        """
        Clip a GeoTIFF to the specified Area of Interest
        
        Args:
            input_path: Path to input GeoTIFF
            output_path: Path for output clipped GeoTIFF
            aoi_bounds: Dictionary with north, south, east, west coordinates
        
        Returns:
            True if successful, False otherwise
        """
        try:
            # Create bounding box geometry
            bbox = box(
                aoi_bounds['west'], 
                aoi_bounds['south'], 
                aoi_bounds['east'], 
                aoi_bounds['north']
            )
            
            with rasterio.open(input_path) as src:
                # Get the image bounds in the source CRS
                img_bounds = src.bounds
                img_bbox = box(img_bounds.left, img_bounds.bottom, img_bounds.right, img_bounds.top)
                
                # Transform AOI to source CRS if needed
                aoi_bbox = bbox
                if src.crs.to_epsg() != 4326:
                    from rasterio.warp import transform_geom
                    bbox_transformed = transform_geom('EPSG:4326', src.crs, bbox.__geo_interface__)
                    aoi_bbox = box(*bbox_transformed['coordinates'][0][0:4])
                
                # Check if AOI overlaps with the image
                if not aoi_bbox.intersects(img_bbox):
                    self.logger.warning(f"AOI does not overlap with the image: {input_path}")
                    self.logger.info(f"Image bounds: {img_bounds}")
                    self.logger.info(f"AOI bounds (transformed): {aoi_bbox.bounds}")
                    
                    # Copy the original image as fallback
                    import shutil
                    shutil.copy(input_path, output_path)
                    self.logger.info(f"Copied original image as fallback: {output_path}")
                    return True
                
                # Perform the clip
                out_image, out_transform = mask(src, [aoi_bbox.__geo_interface__], crop=True)
                out_meta = src.meta.copy()
                
                # Update metadata
                out_meta.update({
                    "driver": "GTiff",
                    "height": out_image.shape[1],
                    "width": out_image.shape[2],
                    "transform": out_transform,
                    "compress": "lzw"
                })
                
                # Write clipped image
                with rasterio.open(output_path, "w", **out_meta) as dest:
                    dest.write(out_image)
                
                self.logger.info(f"Successfully clipped image to: {output_path}")
                return True
                
        except Exception as e:
            self.logger.error(f"Failed to clip image: {str(e)}")
            
            # As a fallback, copy the original image
            try:
                import shutil
                shutil.copy(input_path, output_path)
                self.logger.info(f"Copied original image as fallback after error: {output_path}")
                return True
            except Exception as copy_error:
                self.logger.error(f"Failed to copy original image as fallback: {str(copy_error)}")
                return False
    
    def align_images(self, reference_path: str, target_path: str, output_path: str) -> Tuple[bool, Optional[Dict[str, float]]]:
        """
        Align target image to reference image using phase correlation
        
        Args:
            reference_path: Path to reference image (Image A)
            target_path: Path to target image (Image B) 
            output_path: Path for aligned output image
        
        Returns:
            Tuple of (success, alignment_metadata)
        """
        try:
            with rasterio.open(reference_path) as ref_src, rasterio.open(target_path) as target_src:
                # Read first band of each image for alignment calculation
                ref_data = ref_src.read(1, masked=True)
                target_data = target_src.read(1, masked=True)
                
                # Convert to float for processing
                ref_float = img_as_float(ref_data.filled(0))
                target_float = img_as_float(target_data.filled(0))
                
                # Calculate phase correlation
                shift, error, diffphase = phase_cross_correlation(
                    ref_float, 
                    target_float, 
                    upsample_factor=10
                )
                
                self.logger.info(f"Calculated shift: {shift}, error: {error}")
                
                # Convert pixel shift to geographic coordinates
                pixel_shift_y, pixel_shift_x = shift
                geo_shift_x = pixel_shift_x * target_src.transform[0]
                geo_shift_y = pixel_shift_y * target_src.transform[4]
                
                # Create new transform with shift applied
                new_transform = rasterio.Affine(
                    target_src.transform[0],  # pixel width
                    target_src.transform[1],  # row rotation
                    target_src.transform[2] + geo_shift_x,  # x offset + shift
                    target_src.transform[3],  # column rotation  
                    target_src.transform[4],  # pixel height
                    target_src.transform[5] + geo_shift_y   # y offset + shift
                )
                
                # Read all bands and apply shift
                target_meta = target_src.meta.copy()
                target_meta.update({
                    'transform': new_transform,
                    'compress': 'lzw'
                })
                
                # Write aligned image
                with rasterio.open(output_path, 'w', **target_meta) as dest:
                    for band_idx in range(1, target_src.count + 1):
                        band_data = target_src.read(band_idx)
                        dest.write(band_data, band_idx)
                
                alignment_metadata = {
                    'pixel_shift_x': float(pixel_shift_x),
                    'pixel_shift_y': float(pixel_shift_y),
                    'geo_shift_x': float(geo_shift_x),
                    'geo_shift_y': float(geo_shift_y),
                    'correlation_error': float(error)
                }
                
                self.logger.info(f"Successfully aligned image to: {output_path}")
                return True, alignment_metadata
                
        except Exception as e:
            self.logger.error(f"Failed to align images: {str(e)}")
            return False, None
    
    def process_image_pair(self, 
                          image_a_path: str, 
                          image_b_path: str, 
                          aoi_bounds: Dict[str, float], 
                          output_dir: str,
                          progress_callback: Optional[callable] = None) -> Tuple[bool, Dict[str, Any]]:
        """
        Complete processing pipeline: clip both images to AOI and align Image B to Image A
        
        Args:
            image_a_path: Path to Image A (reference)
            image_b_path: Path to Image B (target to align)
            aoi_bounds: AOI bounds dictionary
            output_dir: Output directory path
            progress_callback: Optional callback for progress updates
        
        Returns:
            Tuple of (success, results_metadata)
        """
        results = {
            'image_a_clipped': None,
            'image_b_aligned': None,
            'alignment_metadata': None,
            'processing_steps': [],
            'warnings': []
        }
        
        try:
            # Define output paths
            image_a_output = os.path.join(output_dir, 'A_clipped.tif')
            image_b_output = os.path.join(output_dir, 'B_clipped_aligned.tif')
            
            # Step 1: Clip Image A to AOI
            if progress_callback:
                progress_callback(20, "Clipping Image A to AOI")
            
            # Check if AOI is valid for Image A
            with rasterio.open(image_a_path) as src_a:
                img_bounds_a = src_a.bounds
                self.logger.info(f"Image A bounds: {img_bounds_a}")
                self.logger.info(f"AOI bounds: {aoi_bounds}")
            
            if not self.clip_to_aoi(image_a_path, image_a_output, aoi_bounds):
                # If clipping fails, we'll use the original image
                self.logger.warning("Failed to clip Image A, using original image")
                import shutil
                shutil.copy(image_a_path, image_a_output)
                results['warnings'].append("AOI may not overlap with Image A, using full image")
            
            results['image_a_clipped'] = image_a_output
            results['processing_steps'].append('Image A processed')
            
            # Step 2: Clip Image B to AOI  
            if progress_callback:
                progress_callback(40, "Clipping Image B to AOI")
            
            temp_b_clipped = os.path.join(output_dir, 'B_clipped_temp.tif')
            if not self.clip_to_aoi(image_b_path, temp_b_clipped, aoi_bounds):
                # If clipping fails, we'll use the original image
                self.logger.warning("Failed to clip Image B, using original image")
                import shutil
                shutil.copy(image_b_path, temp_b_clipped)
                results['warnings'].append("AOI may not overlap with Image B, using full image")
            
            results['processing_steps'].append('Image B processed')
            
            # Step 3: Align clipped Image B to clipped Image A
            if progress_callback:
                progress_callback(70, "Aligning Image B to Image A")
            
            try:
                success, alignment_meta = self.align_images(
                    image_a_output, 
                    temp_b_clipped, 
                    image_b_output
                )
                
                if success:
                    results['image_b_aligned'] = image_b_output
                    results['alignment_metadata'] = alignment_meta
                    results['processing_steps'].append('Image B aligned to Image A')
                else:
                    # If alignment fails, just copy the clipped image B
                    self.logger.warning("Failed to align Image B, using unaligned image")
                    import shutil
                    shutil.copy(temp_b_clipped, image_b_output)
                    results['image_b_aligned'] = image_b_output
                    results['warnings'].append("Failed to align images, using unaligned version")
                    results['processing_steps'].append('Image B copied (alignment failed)')
            except Exception as align_error:
                self.logger.error(f"Alignment failed: {str(align_error)}")
                # If alignment fails, just copy the clipped image B
                import shutil
                shutil.copy(temp_b_clipped, image_b_output)
                results['image_b_aligned'] = image_b_output
                results['warnings'].append(f"Alignment error: {str(align_error)}")
                results['processing_steps'].append('Image B copied (alignment error)')
            
            # Clean up temporary file
            if os.path.exists(temp_b_clipped):
                os.remove(temp_b_clipped)
            
            # Step 4: Generate PNG previews for web display
            if progress_callback:
                progress_callback(85, "Generating web previews")
            
            # Create PNG preview for Image A
            png_a_path, bounds_a = self.create_preview_png(image_a_output, output_dir, 'A_clipped')
            if png_a_path:
                results['preview_a_png'] = png_a_path
                results['preview_a_bounds'] = bounds_a
                results['processing_steps'].append('Image A preview generated')
            
            # Create PNG preview for Image B
            png_b_path, bounds_b = self.create_preview_png(image_b_output, output_dir, 'B_aligned')
            if png_b_path:
                results['preview_b_png'] = png_b_path
                results['preview_b_bounds'] = bounds_b
                results['processing_steps'].append('Image B preview generated')
            
            if progress_callback:
                progress_callback(100, "Processing completed successfully")
            
            return True, results
            
        except Exception as e:
            self.logger.error(f"Processing pipeline failed: {str(e)}")
            
            # Try to create minimal output files as fallback
            try:
                import shutil
                if not os.path.exists(image_a_output) and os.path.exists(image_a_path):
                    shutil.copy(image_a_path, image_a_output)
                    results['image_a_clipped'] = image_a_output
                    results['processing_steps'].append('Image A copied (fallback)')
                
                if not os.path.exists(image_b_output) and os.path.exists(image_b_path):
                    shutil.copy(image_b_path, image_b_output)
                    results['image_b_aligned'] = image_b_output
                    results['processing_steps'].append('Image B copied (fallback)')
                
                results['warnings'].append(f"Processing error: {str(e)}")
                return True, results  # Return True to allow viewing the fallback images
            except Exception as fallback_error:
                self.logger.error(f"Fallback processing failed: {str(fallback_error)}")
                return False, results
