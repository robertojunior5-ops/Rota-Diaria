import React, { useState, useEffect, useRef } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  InfoWindow,
  useMap,
} from '@vis.gl/react-google-maps';
import { Layers, Navigation, User, Wrench } from 'lucide-react';
import { MissionStop, Vehicle } from '../types/route';
import { ThemeMode } from '../services/storageService';

const DEFAULT_MAP_CENTER = { lat: -22.9068, lng: -43.1772 };

interface MapContainerProps {
  apiKey: string;
  missions: MissionStop[];
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  focusedStop: MissionStop | null;
  onSelectStop: (stop: MissionStop) => void;
  theme?: ThemeMode;
}

// Sub-component to manage Route Polylines and Traffic Layer
const MapOverlayLayers: React.FC<{
  missions: MissionStop[];
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  showTraffic: boolean;
}> = ({ missions, vehicles, selectedVehicleId, showTraffic }) => {
  const map = useMap();
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  // Manage Traffic Layer
  useEffect(() => {
    if (!map) return;

    if (showTraffic) {
      if (!trafficLayerRef.current) {
        trafficLayerRef.current = new google.maps.TrafficLayer();
      }
      trafficLayerRef.current.setMap(map);
    } else {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    }

    return () => {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
      }
    };
  }, [map, showTraffic]);

  // Manage Route Polylines
  useEffect(() => {
    if (!map) return;

    // Cleanup existing polylines
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    // Group missions by vehicle using Record to avoid collision with React Map component
    const vehicleMissionsRecord: Record<string, MissionStop[]> = {};
    missions.forEach((m) => {
      if (selectedVehicleId && m.vehicleId !== selectedVehicleId) return;
      if (!vehicleMissionsRecord[m.vehicleId]) {
        vehicleMissionsRecord[m.vehicleId] = [];
      }
      vehicleMissionsRecord[m.vehicleId].push(m);
    });

    const newPolylines: google.maps.Polyline[] = [];

    Object.entries(vehicleMissionsRecord).forEach(([vehicleId, vMissions]) => {
      if (vMissions.length < 2) return;

      const vehicle = vehicles.find((v) => v.id === vehicleId);
      const strokeColor = vehicle?.color || '#3b82f6';

      // Sort by order
      const sorted = [...vMissions].sort((a, b) => a.order - b.order);

      // Connect mission stops in sequence
      const pathCoordinates: google.maps.LatLngLiteral[] = sorted.map((s) => ({
        lat: s.coordinates.lat,
        lng: s.coordinates.lng,
      }));

      const polyline = new google.maps.Polyline({
        path: pathCoordinates,
        geodesic: true,
        strokeColor: strokeColor,
        strokeOpacity: 0.85,
        strokeWeight: 4,
        map: map,
      });

      newPolylines.push(polyline);
    });

    polylinesRef.current = newPolylines;

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, missions, vehicles, selectedVehicleId]);

  return null;
};

// Sub-component to pan to focused stop
const MapFocusHandler: React.FC<{ focusedStop: MissionStop | null }> = ({ focusedStop }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !focusedStop) return;
    map.panTo({
      lat: focusedStop.coordinates.lat,
      lng: focusedStop.coordinates.lng,
    });
    map.setZoom(15);
  }, [map, focusedStop]);

  return null;
};

export const MapContainer: React.FC<MapContainerProps> = ({
  apiKey,
  missions,
  vehicles,
  selectedVehicleId,
  focusedStop,
  onSelectStop,
  theme = 'light',
}) => {
  const [showTraffic, setShowTraffic] = useState(true);
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const [activeInfoWindowStop, setActiveInfoWindowStop] = useState<MissionStop | null>(null);

  // Sync focused stop to open info window
  useEffect(() => {
    if (focusedStop) {
      setActiveInfoWindowStop(focusedStop);
    }
  }, [focusedStop]);

  // Filter missions by selected vehicle if filter is active
  const visibleMissions = selectedVehicleId
    ? missions.filter((m) => m.vehicleId === selectedVehicleId)
    : missions;

  if (!online) {
    return (
      <div className="relative w-full h-full min-h-[400px] flex flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-6 text-center">
        <p className="font-semibold text-slate-800 dark:text-slate-100">Mapa indisponível offline</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Sem conexão, o mapa do Google não carrega. As missões ({visibleMissions.length}) continuam
          na grade e suas alterações serão sincronizadas quando a internet voltar.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[400px] flex flex-col bg-slate-100 dark:bg-slate-900 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm transition-colors duration-200">
      <APIProvider apiKey={apiKey}>
        {/* Map Viewport with strict height handling (CF2) */}
        <div className="w-full h-full flex-1 relative">
          <Map
            defaultCenter={DEFAULT_MAP_CENTER}
            defaultZoom={12}
            gestureHandling="greedy"
            disableDefaultUI={false}
            mapId="DEMO_MAP_ID" // CF9: Mandatory for AdvancedMarkerElement
            colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']} // Critical override
            className="w-full h-full"
            style={{ width: '100%', height: '100%' }}
          >
            <MapOverlayLayers
              missions={missions}
              vehicles={vehicles}
              selectedVehicleId={selectedVehicleId}
              showTraffic={showTraffic}
            />

            <MapFocusHandler focusedStop={focusedStop} />

            {/* Mission Stops Advanced Markers */}
            {visibleMissions.map((stop) => {
              const vehicle = vehicles.find((v) => v.id === stop.vehicleId);
              const color = vehicle?.color || '#3B82F6';

              return (
                <AdvancedMarker
                  key={stop.id}
                  position={stop.coordinates}
                  title={`${stop.client} - ${stop.neighborhood}`}
                  onClick={() => {
                    setActiveInfoWindowStop(stop);
                    onSelectStop(stop);
                  }}
                >
                  <div className="flex flex-col items-center cursor-pointer group">
                    <div
                      className="w-8 h-8 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-white text-xs font-bold transition-transform group-hover:scale-115"
                      style={{ backgroundColor: color }}
                    >
                      {stop.order}
                    </div>
                    <div className="mt-0.5 px-1.5 py-0.5 bg-slate-900/85 text-[10px] font-bold text-white rounded whitespace-nowrap shadow-xs">
                      {stop.client}
                    </div>
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* Stop Detail InfoWindow */}
            {activeInfoWindowStop && (
              <InfoWindow
                position={activeInfoWindowStop.coordinates}
                onCloseClick={() => setActiveInfoWindowStop(null)}
              >
                <div className="p-1.5 max-w-xs text-xs text-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
                    <span className="font-extrabold text-sm uppercase text-slate-900">
                      {activeInfoWindowStop.client}
                    </span>
                    <span className="text-[10px] font-bold font-mono-numbers bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      Parada #{activeInfoWindowStop.order}
                    </span>
                  </div>

                  <div className="text-slate-600 flex items-start gap-1">
                    <Navigation className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                    <span>{activeInfoWindowStop.neighborhood} · {activeInfoWindowStop.fullAddress || ''}</span>
                  </div>

                  {activeInfoWindowStop.serviceType && (
                    <div className="text-slate-700 font-medium">
                      {activeInfoWindowStop.serviceType}
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                    <div className="flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-slate-400" />
                      <span className="font-semibold">{activeInfoWindowStop.mechanicNames}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>{activeInfoWindowStop.helperNames}</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-1.5 rounded text-[11px] flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Distância da base:</span>
                    <span className="font-mono-numbers font-bold text-slate-900">
                      {activeInfoWindowStop.distanceKm} km ({activeInfoWindowStop.durationMinutes} min)
                    </span>
                  </div>
                </div>
              </InfoWindow>
            )}
          </Map>

          {/* Map Floating HUD Controls */}
          <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
            {/* Traffic Toggle Button */}
            <button
              onClick={() => setShowTraffic(!showTraffic)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold shadow-md transition-all cursor-pointer ${
                showTraffic
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title="Alternar camada de tráfego em tempo real do Google Maps"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Trânsito {showTraffic ? 'Ativo' : 'Oculto'}</span>
            </button>
          </div>

          {/* Map Legend Overlay (Bottom Left) */}
          <div className="absolute bottom-3 left-3 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 shadow-md max-w-[280px] text-xs transition-colors">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
              Trajetos das Equipes ({visibleMissions.length} paradas)
            </div>
            <div className="space-y-1">
              {vehicles
                .filter((v) => v.status === 'ativo')
                .map((v) => (
                  <div key={v.id} className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 truncate mr-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: v.color }}
                      />
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {v.defaultDriverName || v.plate}
                      </span>
                    </div>
                    <span className="font-mono-numbers text-slate-500 dark:text-slate-400 shrink-0">
                      {missions.filter((m) => m.vehicleId === v.id).length} paradas
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </APIProvider>
    </div>
  );
};
