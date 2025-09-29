# EO/SAR Split-View Map with AOI Clip & Align

A production-quality full-stack web application for comparing and processing GeoTIFF images with split-view visualization and area of interest (AOI) processing capabilities.

## 🚀 Features

- **Upload & Preview**: Upload two GeoTIFF images and preview them side-by-side
- **Split-View Map**: Interactive Leaflet-based split-view with synchronized pan/zoom
- **AOI Selection**: Draw rectangular areas of interest with live bounds display and coordinate validation
- **Advanced Image Processing**: 
  - Clip images to AOI with overlap detection
  - Align Image B to Image A using phase correlation
  - **Auto-normalized PNG Previews**: Robust 2nd/98th percentile stretching for optimal web display
  - Fallback handling for non-overlapping AOI bounds
- **Real-time Status**: Job status tracking with progress updates and detailed logging
- **Error Handling**: Comprehensive validation and user-friendly error messages
- **Web-Optimized Display**: PNG previews with proper contrast enhancement for single-band imagery

## 🛠 Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Leaflet + TailwindCSS
- **Backend**: Node.js + Express + TypeScript
- **Image Processing**: Python + Rasterio + GDAL + scikit-image + NumPy + Matplotlib
- **Containerization**: Docker + Docker Compose
- **Map Library**: Leaflet with image overlay support for PNG previews

## 📋 Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Python 3.9+ (for local development)

## 🏗 Project Structure

```
.
├── web/                    # React + TypeScript frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── services/      # API service layer
│   │   ├── types/         # TypeScript type definitions
│   │   └── utils/         # Utility functions
│   ├── Dockerfile
│   └── package.json
├── api/                    # Node.js + TypeScript backend
│   ├── src/
│   │   ├── controllers/   # Request handlers
│   │   ├── middleware/    # Express middleware
│   │   ├── routes/        # API route definitions
│   │   ├── services/      # Business logic
│   │   ├── types/         # TypeScript interfaces
│   │   └── utils/         # Helper functions
│   ├── Dockerfile
│   └── package.json
├── worker/                 # Python image processing worker
│   ├── src/
│   │   ├── processors/    # Image processing modules
│   │   └── utils/         # Utility functions
│   ├── worker.py          # Main CLI entry point
│   ├── Dockerfile
│   └── requirements.txt
├── data/                   # Shared volume (gitignored)
│   ├── uploads/           # Uploaded GeoTIFF files
│   └── outputs/           # Processed results
├── docker-compose.yml
└── README.md
```

## 🚀 Quick Start

1. **Clone and navigate to the project**:
   ```bash
   git clone <repository-url>
   cd map_app
   ```

2. **Start the application**:
   ```bash
   docker-compose up --build
   ```

3. **Access the application**:
   - Frontend: http://localhost:5173
   - API: http://localhost:8080/api

## 📡 API Endpoints

### Upload Endpoint
```http
POST /api/upload
Content-Type: multipart/form-data

Response: { "imageId": "unique-id", "filename": "example.tif", "size": 12345 }
```

### Job Creation
```http
POST /api/jobs
Content-Type: application/json

{
  "imageAId": "image-a-id",
  "imageBId": "image-b-id",
  "aoi": {
    "north": 40.7829,
    "south": 40.7489,
    "east": -73.9441,
    "west": -73.9927
  }
}

Response: { "jobId": "job-uuid" }
```

### Job Status
```http
GET /api/jobs/:jobId

Response: {
  "jobId": "job-uuid",
  "status": "pending|running|completed|failed",
  "progress": 0-100,
  "outputs": {
    "imageAUrl": "/api/outputs/job-uuid/A_clipped.tif",
    "imageBUrl": "/api/outputs/job-uuid/B_clipped_aligned.tif",
    "previewAUrl": "/api/outputs/job-uuid/A_clipped_preview.png",
    "previewBUrl": "/api/outputs/job-uuid/B_aligned_preview.png",
    "previewABounds": { "left": -180, "bottom": -90, "right": 180, "top": 90 },
    "previewBBounds": { "left": -180, "bottom": -90, "right": 180, "top": 90 }
  }
}
```

## 🔬 Image Processing Pipeline

The Python worker performs the following enhanced steps:

1. **Input Validation**: Verify GeoTIFF files and AOI bounds
2. **Coordinate Transformation**: Convert AOI from EPSG:4326 to image CRS
3. **Overlap Detection**: Check if AOI overlaps with image bounds before processing
4. **Image Clipping**: Clip both images to the AOI using `rasterio.mask`
5. **Image Alignment**: Register Image B to Image A using phase cross-correlation
6. **Preview Generation**: Create normalized PNG previews with 2nd/98th percentile stretching
7. **Output Generation**: Save processed GeoTIFF files and web-optimized PNG previews

### PNG Preview Generation

The worker automatically generates web-optimized PNG previews alongside the original GeoTIFF outputs:

- **Normalization**: 2nd/98th percentile linear stretching for optimal contrast
- **Single-band Support**: Proper handling of SAR and single-channel imagery
- **8-bit Conversion**: Efficient web display with reduced file sizes
- **Geographic Bounds**: Preserved spatial reference for accurate map overlay
- **Fallback Handling**: Graceful degradation when AOI doesn't overlap with imagery

### Alignment Method

We use **phase cross-correlation** from scikit-image for deterministic image alignment:

- **Advantages**: Fast, robust to noise, sub-pixel accuracy
- **Method**: `skimage.registration.phase_cross_correlation`
- **Application**: Compute translation offset and apply using `rasterio.warp.reproject`
- **Fallback**: Copy unaligned image if correlation fails

This method works well for images with similar content and moderate geometric differences.

## 🔧 Development

### Complete Local Setup

Follow these steps to run the entire application stack locally:

1. **Set up the frontend**:
   ```bash
   cd web
   npm install
   npm run dev
   ```
   This will start the frontend at http://localhost:5173

2. **Set up the backend API**:
   ```bash
   cd api
   npm install
   npm run dev
   ```
   This will start the API server at http://localhost:8080

3. **Set up the Python worker with virtual environment**:
   ```bash
   cd worker
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```

4. **Verify worker installation**:
   ```bash
   # Make sure you're in the worker directory with venv activated
   python worker.py --help
   ```

5. **Configure API to use local worker**:
   The API is configured to automatically use the local virtual environment's Python executable. If you encounter any issues, check that the paths in `api/src/services/jobService.ts` are correctly pointing to your virtual environment.

### Individual Component Development

#### Frontend Development
```bash
cd web
npm install
npm run dev
```

#### Backend Development
```bash
cd api
npm install
npm run dev
```

#### Worker Development
```bash
cd worker
# Create and activate virtual environment if not already done
python3 -m venv venv
source venv/bin/activate
# Install dependencies
pip install -r requirements.txt
# Test the worker
python worker.py --help
```

## ⚠️ Known Limitations

1. **File Size**: Optimized for GeoTIFF files up to 150MB
2. **Alignment**: Phase correlation works best with overlapping content
3. **CRS Support**: Assumes common geographic coordinate systems
4. **Browser Performance**: Large rasters use PNG previews for optimal display
5. **Single-band Optimization**: Best results with single-channel SAR/EO imagery

## 🔧 Configuration

### Environment Variables

**API Service**:
- `NODE_ENV`: Development/production mode
- `PORT`: Server port (default: 8080)
- `UPLOAD_DIR`: Upload directory path
- `OUTPUT_DIR`: Output directory path
- `PYTHON_PATH`: Path to Python executable with required dependencies

**Worker Service**:
- `PYTHONUNBUFFERED`: Enable real-time logging
- `PYTHONPATH`: Python module search path

## 📊 Performance Considerations

- **Memory Usage**: Large GeoTIFF files are processed in chunks
- **Processing Time**: Typical job completion: 30-120 seconds
- **Concurrency**: Single worker process (can be scaled)
- **Storage**: Temporary files are cleaned up after processing
- **Web Display**: PNG previews provide fast loading and optimal contrast
- **Fallback Processing**: Robust error handling prevents job failures

## 🐛 Troubleshooting

### ⚠️ Docker note (important for reviewers)

**Status:** The full processing pipeline runs inside Docker (worker produces GeoTIFFs and PNG previews).  
**Observation:** When running the site via `npm run dev` locally, the UI displays previews correctly. When running the whole stack with `docker compose up --build`, processing completes and preview files are produced in the shared `/data/outputs/<jobId>` folder — however, the browser may not load preview images automatically because the API must return preview URLs that are *resolvable from the reviewer's browser*.

### Common Issues

**Images not displaying in processed view:**
- Check browser console for network errors
- Verify PNG previews were generated in job outputs
- Ensure AOI overlaps with uploaded imagery

**Processing stuck at 10%:**
- Check API logs for Python worker errors
- Verify virtual environment has all dependencies
- Ensure sufficient disk space in output directory

**Poor image contrast:**
- PNG previews use automatic 2nd/98th percentile stretching
- Single-band images are optimized for grayscale display
- Original GeoTIFF files preserve full dynamic range

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes with proper TypeScript typing
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details
