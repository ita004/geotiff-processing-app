# Use official Python image and install GDAL
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies including GDAL
RUN apt-get update && apt-get install -y \
    gdal-bin \
    libgdal-dev \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Set GDAL environment variables
ENV GDAL_DATA=/usr/share/gdal
ENV PROJ_LIB=/usr/share/proj
ENV GDAL_VERSION=3.10.3

# Copy requirements first for better caching
COPY requirements.txt .

# Install Python dependencies
# Install GDAL Python bindings to match system GDAL version
RUN pip install --no-cache-dir GDAL==$(gdal-config --version) && \
    pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Create data directories
RUN mkdir -p /data/uploads /data/outputs

# Set Python path
ENV PYTHONPATH=/app
ENV PYTHONUNBUFFERED=1

# Make worker script executable
RUN chmod +x worker.py

# Keep container running (worker is executed from API container)
CMD ["tail", "-f", "/dev/null"]
