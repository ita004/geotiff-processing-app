# Development stage
FROM node:18-bullseye AS development

WORKDIR /app

# Install Python and pip for worker execution
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    gdal-bin \
    libgdal-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy package files
COPY package*.json ./
COPY tsconfig*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY src/ ./src

# Build the application
RUN npm run build

# Production stage
FROM node:18-bullseye AS production

WORKDIR /app

# Install Python and pip for worker execution
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    gdal-bin \
    libgdal-dev \
    && rm -rf /var/lib/apt/lists/*

# Set NODE_ENV to production
ENV NODE_ENV=production

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm install --only=production

# Copy built files from development stage
COPY --from=development /app/dist ./dist

# Create necessary directories
RUN mkdir -p /data/uploads /data/outputs

# Install worker Python dependencies
COPY worker-requirements.txt ./
RUN pip3 install --no-cache-dir -r worker-requirements.txt

# Set permissions for data directories
RUN chown -R node:node /data

# Switch to non-root user
USER node

# Expose the port the app runs on
EXPOSE 8080

# Command to run the application
CMD ["node", "dist/index.js"]
