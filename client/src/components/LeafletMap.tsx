import { useEffect, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { resolveCity, type LocalityDefinition } from '@vibelease/shared';
import { ExternalLink, LocateFixed, RotateCcw } from 'lucide-react';

const DEFAULT_TILE_URL =
  import.meta.env.VITE_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export interface MapMarkerItem {
  id: string;
  name: string;
  lat: number;
  lng: number;
  count?: number;
  subtitle?: string;
}

export interface NeighbourhoodMapProps {
  city: string;
  markers?: MapMarkerItem[];
  selectedLocality?: string;
  onSelectLocality?: (localityName: string) => void;
  onSearchArea?: (center: { lat: number; lng: number }) => void;
  onReset?: () => void;
  heightClass?: string;
}

function MapViewportController({
  center,
  zoom,
  onMoveEnd,
}: {
  center: [number, number];
  zoom: number;
  onMoveEnd?: (c: { lat: number; lng: number }) => void;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);

  useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      onMoveEnd?.({ lat: c.lat, lng: c.lng });
    },
  });

  return null;
}

export default function LeafletMap({
  city,
  markers,
  selectedLocality,
  onSelectLocality,
  onSearchArea,
  onReset,
  heightClass,
}: NeighbourhoodMapProps) {
  const cityDef = resolveCity(city);
  const [tileError, setTileError] = useState(false);
  const [pannedCenter, setPannedCenter] = useState<{ lat: number; lng: number } | null>(null);

  if (!cityDef) {
    return (
      <div className="bg-sand/50 border border-border rounded-2xl p-6 text-xs text-muted">
        Select a supported city to view the interactive neighbourhood map.
      </div>
    );
  }

  const displayMarkers: MapMarkerItem[] =
    markers ??
    cityDef.localities.map((loc: LocalityDefinition) => ({
      id: loc.id,
      name: loc.name,
      lat: loc.lat,
      lng: loc.lng,
    }));

  const selectedMarker = displayMarkers.find(
    (m) => m.name.toLowerCase() === selectedLocality?.toLowerCase()
  );

  return (
    <div className="bg-surface border border-border rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-charcoal">
          {cityDef.name} Neighbourhoods{' '}
          <span className="text-muted font-normal">(public area centroids)</span>
        </span>
        <div className="flex items-center gap-2">
          {pannedCenter && onSearchArea && (
            <button
              type="button"
              onClick={() => {
                onSearchArea(pannedCenter);
                setPannedCenter(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-forest text-white font-medium hover:bg-forest-dark"
            >
              <LocateFixed className="w-3 h-3" />
              Search this area
            </button>
          )}
          {selectedMarker && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${selectedMarker.lat},${selectedMarker.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border text-forest font-medium hover:bg-forest-soft/50"
            >
              Directions
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {onReset && (
            <button
              type="button"
              onClick={() => {
                setPannedCenter(null);
                onReset();
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border text-muted hover:text-charcoal"
              title="Reset map"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {tileError && (
        <div className="px-4 py-2 bg-terracotta-soft text-xs text-terracotta-dark border-b border-terracotta/20">
          Map tiles are temporarily unavailable. Neighbourhood markers, search, and distance matching
          continue to work normally.
        </div>
      )}

      <div className={`relative w-full ${heightClass}`}>
        <MapContainer
          center={[cityDef.center.lat, cityDef.center.lng]}
          zoom={cityDef.defaultZoom}
          className="w-full h-full z-10"
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url={DEFAULT_TILE_URL}
            eventHandlers={{
              tileerror: () => setTileError(true),
            }}
          />
          <MapViewportController
            center={[cityDef.center.lat, cityDef.center.lng]}
            zoom={cityDef.defaultZoom}
            onMoveEnd={(c) => setPannedCenter(c)}
          />
          {displayMarkers.map((m) => {
            const isSelected = m.name.toLowerCase() === selectedLocality?.toLowerCase();
            return (
              <CircleMarker
                key={m.id}
                center={[m.lat, m.lng]}
                radius={isSelected ? 10 : m.count && m.count > 0 ? 8 : 5}
                pathOptions={{
                  color: isSelected ? '#C86D51' : '#2D5A43',
                  fillColor: isSelected ? '#C86D51' : '#2D5A43',
                  fillOpacity: isSelected ? 0.85 : m.count && m.count > 0 ? 0.65 : 0.25,
                  weight: isSelected ? 2.5 : 1.5,
                }}
                eventHandlers={{
                  click: () => onSelectLocality?.(m.name),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-semibold">{m.name}</p>
                    {m.count !== undefined && (
                      <p className="text-muted">{m.count} compatible profile(s)</p>
                    )}
                    {m.subtitle && <p className="text-muted">{m.subtitle}</p>}
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-forest underline inline-block pt-0.5"
                    >
                      Open in Google Maps
                    </a>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}

