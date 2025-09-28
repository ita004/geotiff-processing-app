/**
 * Split-view map component with Leaflet integration
 */

import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import Split from 'react-split';
import { useAppStore } from '@/hooks/useAppStore';
import { boundsToAOI } from '@/utils/geoUtils';

// Fix for default markers in Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface MapPaneProps {
  imageId?: string;
  isLeft: boolean;
  onMapReady?: (map: L.Map) => void;
}

const MapPane: React.FC<MapPaneProps> = ({ imageId, isLeft, onMapReady }) => {
  const map = useMap();
  const { aoi, setAOI, showProcessedOutputs, currentJob } = useAppStore();
  const [drawingLayer, setDrawingLayer] = useState<L.Rectangle | null>(null);
  
  // Apply cursor styling when on the left map (drawing enabled)
  useEffect(() => {
    if (isLeft) {
      const mapElement = map.getContainer();
      mapElement.style.cursor = 'crosshair';
    }
    
    return () => {
      if (isLeft) {
        const mapElement = map.getContainer();
        mapElement.style.cursor = '';
      }
    };
  }, [map, isLeft]);

  // Map event handlers for AOI drawing (only on left map)
  useMapEvents({
    mousedown: (e) => {
      if (!isLeft) return;
      
      const startLatLng = e.latlng;
      let tempRect: L.Rectangle | null = null;

      const onMouseMove = (moveEvent: L.LeafletMouseEvent) => {
        if (tempRect) {
          map.removeLayer(tempRect);
        }
        
        const bounds = L.latLngBounds(startLatLng, moveEvent.latlng);
        tempRect = L.rectangle(bounds, {
          color: '#3b82f6',
          weight: 2,
          fillOpacity: 0.2,
        }).addTo(map);
      };

      const onMouseUp = () => {
        map.off('mousemove', onMouseMove);
        map.off('mouseup', onMouseUp);
        
        if (tempRect) {
          const bounds = tempRect.getBounds();
          
          // Ensure the bounds are valid - if it's a single point click, expand it slightly
          const north = bounds.getNorth();
          const south = bounds.getSouth();
          const east = bounds.getEast();
          const west = bounds.getWest();
          
          // Check if the rectangle is too small (essentially a point)
          const isPoint = Math.abs(north - south) < 0.0001 && Math.abs(east - west) < 0.0001;
          
          let validBounds;
          if (isPoint) {
            // Expand the point to a small rectangle (0.01 degrees in each direction)
            validBounds = L.latLngBounds(
              [south - 0.01, west - 0.01],
              [north + 0.01, east + 0.01]
            );
          } else {
            validBounds = bounds;
          }
          
          const newAOI = boundsToAOI(validBounds);
          setAOI(newAOI);
          
          // Remove temporary rectangle and add permanent one
          map.removeLayer(tempRect);
          
          if (drawingLayer) {
            map.removeLayer(drawingLayer);
          }
          
          const permanentRect = L.rectangle(validBounds, {
            color: '#3b82f6',
            weight: 2,
            fillOpacity: 0.2,
          }).addTo(map);
          
          setDrawingLayer(permanentRect);
        }
      };

      // Add event listeners
      map.on('mousemove', onMouseMove);
      map.on('mouseup', onMouseUp);
    },
  });

  // Load image layer (PNG preview for processed, placeholder for original)
  useEffect(() => {
    if (!imageId) return;

    let currentOverlay: L.Layer | null = null;

    const loadImageLayer = async () => {
      try {
        let imageUrl: string | null = null;
        let bounds: L.LatLngBoundsExpression | null = null;
        
        if (showProcessedOutputs && currentJob?.outputs) {
          // Use PNG previews for processed outputs
          const previewUrl = isLeft ? currentJob.outputs.previewAUrl : currentJob.outputs.previewBUrl;
          const previewBounds = isLeft ? currentJob.outputs.previewABounds : currentJob.outputs.previewBBounds;
          
          if (previewUrl && previewBounds) {
            imageUrl = previewUrl;
            bounds = [
              [previewBounds.bottom, previewBounds.left],
              [previewBounds.top, previewBounds.right]
            ];
            console.log(`Loading PNG preview from: ${imageUrl}`);
          }
        }
        
        // Fallback to placeholder if no preview available
        if (!imageUrl || !bounds) {
          console.log(`No preview available, showing placeholder for ${isLeft ? 'Image A' : 'Image B'}`);
          bounds = [
            [30, 30],
            [50, 50]
          ];
        }
        
        // Remove existing overlay if any
        if (currentOverlay) {
          map.removeLayer(currentOverlay);
          currentOverlay = null;
        }
        
        if (imageUrl) {
          // Create image overlay for PNG preview
          currentOverlay = L.imageOverlay(imageUrl, bounds as L.LatLngBoundsExpression, {
            opacity: 0.8
          }).addTo(map);
        } else {
          // Create placeholder rectangle
          currentOverlay = L.rectangle(bounds as L.LatLngBoundsExpression, {
            color: isLeft ? '#ff3300' : '#0033ff',
            weight: 1,
            fillOpacity: 0.2
          }).addTo(map);
        }
        
        // Only fit bounds once when both maps are ready and we have valid bounds
        if (bounds && bounds[0][0] !== 30) { // Not placeholder bounds
          setTimeout(() => {
            try {
              map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [10, 10] });
            } catch (e) {
              console.warn('Could not fit bounds:', e);
            }
          }, 100);
        }
        
      } catch (error) {
        console.error('Failed to load image layer:', error);
      }
    };

    loadImageLayer();
    
    // Cleanup function
    return () => {
      if (currentOverlay) {
        map.removeLayer(currentOverlay);
      }
    };
  }, [imageId, showProcessedOutputs, currentJob, isLeft, map]);

  // Update AOI rectangle when AOI changes
  useEffect(() => {
    if (!isLeft) return;

    if (drawingLayer) {
      map.removeLayer(drawingLayer);
      setDrawingLayer(null);
    }

    if (aoi) {
      const bounds = L.latLngBounds(
        [aoi.south, aoi.west],
        [aoi.north, aoi.east]
      );
      
      const rect = L.rectangle(bounds, {
        color: '#3b82f6',
        weight: 2,
        fillOpacity: 0.2,
      }).addTo(map);
      
      setDrawingLayer(rect);
    }
  }, [aoi, isLeft, map]);

  // Notify parent when map is ready
  useEffect(() => {
    if (onMapReady) {
      onMapReady(map);
    }
  }, [map, onMapReady]);

  return null;
};

interface SplitViewMapProps {
  className?: string;
}

export const SplitViewMap: React.FC<SplitViewMapProps> = ({ className = '' }) => {
  const { imageA, imageB } = useAppStore();
  const leftMapRef = useRef<L.Map | null>(null);
  const rightMapRef = useRef<L.Map | null>(null);
  const isSyncingRef = useRef(false);

  const handleLeftMapReady = (map: L.Map) => {
    leftMapRef.current = map;
    syncMaps();
  };

  const handleRightMapReady = (map: L.Map) => {
    rightMapRef.current = map;
    syncMaps();
  };

  const syncMaps = () => {
    if (!leftMapRef.current || !rightMapRef.current) return;

    const leftMap = leftMapRef.current;
    const rightMap = rightMapRef.current;
    
    // Remove any existing event listeners to prevent duplicates
    leftMap.off('moveend');
    rightMap.off('moveend');
    
    // Sync function with global flag to prevent recursion
    const syncFromLeft = () => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      
      try {
        const center = leftMap.getCenter();
        const zoom = leftMap.getZoom();
        rightMap.setView(center, zoom, { animate: false });
      } catch (error) {
        console.warn('Error syncing from left map:', error);
      }
      
      setTimeout(() => {
        isSyncingRef.current = false;
      }, 50);
    };
    
    const syncFromRight = () => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      
      try {
        const center = rightMap.getCenter();
        const zoom = rightMap.getZoom();
        leftMap.setView(center, zoom, { animate: false });
      } catch (error) {
        console.warn('Error syncing from right map:', error);
      }
      
      setTimeout(() => {
        isSyncingRef.current = false;
      }, 50);
    };
    
    // Add event listeners
    leftMap.on('moveend', syncFromLeft);
    rightMap.on('moveend', syncFromRight);
  };

  return (
    <div className={`h-full ${className}`}>
      <Split
        sizes={[50, 50]}
        minSize={300}
        expandToMin={false}
        gutterSize={10}
        gutterAlign="center"
        snapOffset={30}
        dragInterval={1}
        direction="horizontal"
        cursor="col-resize"
        className="flex h-full"
      >
        {/* Left Map - Image A */}
        <div className="relative">
          <div className="absolute top-2 left-2 z-[1000] bg-white px-2 py-1 rounded shadow text-sm font-medium">
            Image A {imageA ? `(${imageA.originalName})` : '(No image)'}
          </div>
          <MapContainer
            center={[0, 0]}
            zoom={2}
            style={{ height: '100%', width: '100%' }}
            zoomControl={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapPane
              imageId={imageA?.imageId}
              isLeft={true}
              onMapReady={handleLeftMapReady}
            />
          </MapContainer>
        </div>

        {/* Right Map - Image B */}
        <div className="relative">
          <div className="absolute top-2 left-2 z-[1000] bg-white px-2 py-1 rounded shadow text-sm font-medium">
            Image B {imageB ? `(${imageB.originalName})` : '(No image)'}
          </div>
          <MapContainer
            center={[0, 0]}
            zoom={2}
            style={{ height: '100%', width: '100%' }}
            zoomControl={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapPane
              imageId={imageB?.imageId}
              isLeft={false}
              onMapReady={handleRightMapReady}
            />
          </MapContainer>
        </div>
      </Split>
      
      {/* Instructions */}
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 z-[1000] bg-black bg-opacity-75 text-white px-4 py-2 rounded text-sm">
        Click and drag on the left map to draw an AOI rectangle
      </div>
    </div>
  );
};
