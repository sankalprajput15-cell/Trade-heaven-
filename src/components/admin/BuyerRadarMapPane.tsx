import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  BookmarkPlus,
  ExternalLink,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ThumbsDown,
  Globe,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Filter,
  Sparkles,
  StopCircle,
  Plus,
  Minus,
  Crosshair,
  X
} from 'lucide-react';
import type { AuthUser } from '../../types';
import {
  buyerRadarService,
  type BuyerRadarLead,
  type BuyerRadarLearningRules,
  type BuyerRadarScope,
  type BuyerRadarTargetRole,
  REJECT_REASON_TAGS
} from '../../services/buyerRadarService';

export interface TransientMapBuyer {
  placeId: string;
  displayName: string;
  formattedAddress?: string;
  location: { lat: number; lng: number };
  websiteURI?: string;
  googleMapsURI?: string;
  primaryTypeDisplayName?: string;
  country: string;
  waveNumber: number;
}

interface BuyerRadarMapPaneProps {
  searchTriggerId: number;
  productQuery: string;
  market: string;
  radiusKm: number;
  businessType: string;
  targetRole: BuyerRadarTargetRole;
  center: { lat: number; lng: number };
  learningRules: BuyerRadarLearningRules;
  pipelineLeads?: BuyerRadarLead[];
  currentUser?: AuthUser | null;
  scope?: BuyerRadarScope;
  onPlacesDiscovered: (places: TransientMapBuyer[], suppressedCount: number, waveNumber: number) => void;
  onSavePlaceLead: (place: TransientMapBuyer, autoApprove: boolean) => Promise<void>;
  onRejectPlaceLead: (place: TransientMapBuyer, reasonTag: string, negativeKeyword?: string) => Promise<void>;
  onSwitchToWebSearch?: () => void;
  onResetSearch?: () => void;
}

const BUYER_WAVE_SYNONYMS = [
  'importer',
  'wholesaler',
  'distributor',
  'bulk buyer',
  'trading company',
  'procurement company',
  'supply distributor',
  'wholesale merchant'
];

const SUPPLIER_WAVE_SYNONYMS = [
  'manufacturer',
  'exporter',
  'factory',
  'wholesale supplier',
  'producer',
  'OEM supplier',
  'industrial supplier',
  'bulk vendor'
];

// Geographic ring offsets so consecutive waves sweep adjacent industrial zones & hubs
const GEO_OFFSETS: Array<{ dLat: number; dLng: number }> = [
  { dLat: 0, dLng: 0 },
  { dLat: 0.45, dLng: 0 },
  { dLat: -0.45, dLng: 0 },
  { dLat: 0, dLng: 0.55 },
  { dLat: 0, dLng: -0.55 },
  { dLat: 0.55, dLng: 0.55 },
  { dLat: -0.55, dLng: -0.55 },
  { dLat: 0.55, dLng: -0.55 },
  { dLat: -0.55, dLng: 0.55 },
  { dLat: 1.0, dLng: 0.2 },
  { dLat: -1.0, dLng: -0.2 },
  { dLat: 0.2, dLng: 1.1 }
];

function normalizeHost(raw?: string): string {
  if (!raw) return '';
  try {
    const withProto = raw.startsWith('http') ? raw : `https://${raw}`;
    return new URL(withProto).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function isSuppressedByRules(place: TransientMapBuyer, rules: BuyerRadarLearningRules): boolean {
  const pid = place.placeId.toLowerCase();
  const host = normalizeHost(place.websiteURI);
  const haystack = `${place.displayName} ${place.primaryTypeDisplayName || ''}`.toLowerCase();

  for (const r of rules.suppressions) {
    const v = r.value.toLowerCase().trim();
    if (!v) continue;
    if (r.type === 'PLACE_ID' && pid && pid === v) return true;
    if (r.type === 'DOMAIN' && host && (host === v || host.endsWith(`.${v}`))) return true;
    if (r.type === 'KEYWORD' && v.length >= 3 && haystack.includes(v)) return true;
  }
  return false;
}

function notifyQuotaExceeded() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

// Slippy-map Web Mercator projection helpers for Interactive OSM Radar
function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = 256 * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat: Math.max(-85, Math.min(85, lat)), lng: Math.max(-180, Math.min(180, lng)) };
}

function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
}

const InteractiveOsmRadarMap: React.FC<{
  center: { lat: number; lng: number };
  radiusKm: number;
  places: TransientMapBuyer[];
  targetRole: BuyerRadarTargetRole;
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string | null) => void;
}> = ({ center, radiusKm, places, targetRole, selectedPlaceId, onSelectPlace }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 640, height: 500 });
  const [zoom, setZoom] = useState(10);
  const [viewCenter, setViewCenter] = useState(center);
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; worldX: number; worldY: number } | null>(null);

  useEffect(() => {
    setViewCenter(center);
  }, [center.lat, center.lng]);

  useEffect(() => {
    if (selectedPlaceId) {
      const target = places.find((p) => p.placeId === selectedPlaceId);
      if (target) {
        setViewCenter(target.location);
        setZoom((z) => Math.max(z, 11));
      }
    }
  }, [selectedPlaceId, places]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, []);

  const centerWorld = latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom);
  const nTiles = Math.pow(2, zoom);
  const minTileX = Math.floor((centerWorld.x - size.width / 2) / 256);
  const maxTileX = Math.floor((centerWorld.x + size.width / 2) / 256);
  const minTileY = Math.floor((centerWorld.y - size.height / 2) / 256);
  const maxTileY = Math.floor((centerWorld.y + size.height / 2) / 256);

  const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
  for (let tx = minTileX; tx <= maxTileX; tx++) {
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      if (ty < 0 || ty >= nTiles) continue;
      const wrappedX = ((tx % nTiles) + nTiles) % nTiles;
      const left = tx * 256 - (centerWorld.x - size.width / 2);
      const top = ty * 256 - (centerWorld.y - size.height / 2);
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        left,
        top
      });
    }
  }

  const mpp = Math.max(1, metersPerPixel(viewCenter.lat, zoom));
  const radiusPx = Math.min(240, Math.max(24, (radiusKm * 1000) / mpp));
  const targetOriginWorld = latLngToWorldPx(center.lat, center.lng, zoom);
  const originLeft = size.width / 2 + (targetOriginWorld.x - centerWorld.x);
  const originTop = size.height / 2 + (targetOriginWorld.y - centerWorld.y);

  const activePlace = useMemo(
    () => places.find((p) => p.placeId === selectedPlaceId) || null,
    [places, selectedPlaceId]
  );

  return (
    <div
      ref={containerRef}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-map-ui]')) return;
        const cw = latLngToWorldPx(viewCenter.lat, viewCenter.lng, zoom);
        dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, worldX: cw.x, worldY: cw.y };
      }}
      onMouseMove={(e) => {
        if (!dragRef.current?.active) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        setViewCenter(worldPxToLatLng(dragRef.current.worldX - dx, dragRef.current.worldY - dy, zoom));
      }}
      onMouseUp={() => {
        if (dragRef.current) dragRef.current.active = false;
      }}
      onMouseLeave={() => {
        if (dragRef.current) dragRef.current.active = false;
      }}
      className="relative w-full h-full select-none overflow-hidden bg-slate-900 cursor-grab active:cursor-grabbing"
    >
      {/* Clean SVG Geo-Radar Grid Backdrop (always visible behind tiles or when map tiles/API key are unavailable) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <defs>
          <pattern id="radar-geo-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
          </pattern>
          <radialGradient id="radar-sweep-grad" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.18)" />
            <stop offset="65%" stopColor="rgba(15,41,77,0.42)" />
            <stop offset="100%" stopColor="rgba(15,23,42,0.92)" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#radar-sweep-grad)" />
        <rect width="100%" height="100%" fill="url(#radar-geo-grid)" />
      </svg>

      {/* OSM Raster Slippy Tiles (auto-hidden cleanly on error so zero broken tile icons ever show) */}
      <div className="absolute inset-0 pointer-events-none">
        {tiles.map((t) =>
          failedTiles[t.key] ? null : (
            <img
              key={t.key}
              src={t.url}
              alt=""
              draggable={false}
              onError={() =>
                setFailedTiles((prev) => (prev[t.key] ? prev : { ...prev, [t.key]: true }))
              }
              style={{ left: `${t.left}px`, top: `${t.top}px`, width: '256px', height: '256px' }}
              className="absolute max-w-none"
            />
          )
        )}
      </div>

      {/* Radar Search Radius Overlay */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <circle
          cx={originLeft}
          cy={originTop}
          r={radiusPx}
          fill={targetRole === 'SUPPLIERS' ? 'rgba(16,185,129,0.12)' : 'rgba(234,88,12,0.10)'}
          stroke={targetRole === 'SUPPLIERS' ? '#34D399' : '#FB923C'}
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />
        <circle
          cx={originLeft}
          cy={originTop}
          r={Math.max(12, Math.round(radiusPx * 0.55))}
          fill="none"
          stroke="rgba(148,163,184,0.35)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        <circle cx={originLeft} cy={originTop} r="5" fill="#EA580C" stroke="#FFFFFF" strokeWidth="2" />
      </svg>

      {/* Numbered Company Markers */}
      {places.map((place, idx) => {
        const w = latLngToWorldPx(place.location.lat, place.location.lng, zoom);
        const left = size.width / 2 + (w.x - centerWorld.x);
        const top = size.height / 2 + (w.y - centerWorld.y);
        if (left < -30 || left > size.width + 30 || top < -30 || top > size.height + 30) return null;
        const isSelected = place.placeId === selectedPlaceId;
        const isSupplier = targetRole === 'SUPPLIERS';
        return (
          <button
            key={place.placeId || idx}
            type="button"
            data-map-ui="true"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPlace(place.placeId);
            }}
            style={{ left: `${left}px`, top: `${top}px` }}
            title={place.displayName}
            className={`absolute -translate-x-1/2 -translate-y-full px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white shadow-md border-2 transition-transform cursor-pointer ${
              isSelected
                ? 'z-30 scale-115 bg-[#EA580C] border-white'
                : isSupplier
                  ? 'z-10 bg-emerald-800 border-emerald-200 hover:scale-110'
                  : 'z-10 bg-[#0F294D] border-blue-200 hover:scale-110'
            }`}
          >
            {idx + 1}
          </button>
        );
      })}

      {/* Selected Pin Popup Card */}
      {activePlace && (
        <div
          data-map-ui="true"
          className="absolute bottom-8 left-3 right-14 sm:right-auto sm:w-80 bg-white/95 backdrop-blur rounded-xl border border-slate-200 shadow-lg p-3 z-40"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#0F294D] truncate">{activePlace.displayName}</p>
              <p className="text-[10px] font-semibold text-orange-700 mt-0.5">
                Wave #{activePlace.waveNumber} • {activePlace.primaryTypeDisplayName || activePlace.country}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectPlace(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {activePlace.formattedAddress && (
            <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{activePlace.formattedAddress}</p>
          )}
          <div className="flex items-center gap-3 mt-2 text-[11px]">
            {activePlace.websiteURI && (
              <a
                href={activePlace.websiteURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
              >
                <Globe className="w-3 h-3" /> Website
              </a>
            )}
            {activePlace.googleMapsURI && (
              <a
                href={activePlace.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-slate-700 hover:underline"
              >
                <ExternalLink className="w-3 h-3" /> Registry Record
              </a>
            )}
          </div>
        </div>
      )}

      {/* Zoom & Recenter Controls */}
      <div data-map-ui="true" className="absolute top-3 right-3 flex flex-col gap-1.5 z-30">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(16, z + 1))}
          className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-[#0F294D] hover:bg-slate-50 cursor-pointer"
          title="Zoom in"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(3, z - 1))}
          className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-[#0F294D] hover:bg-slate-50 cursor-pointer"
          title="Zoom out"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setViewCenter(center);
            setZoom(10);
          }}
          className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-[#EA580C] hover:bg-slate-50 cursor-pointer"
          title="Recenter Radar"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Badge & Attribution */}
      <div className="absolute bottom-2 left-2 bg-slate-950/80 backdrop-blur border border-slate-700/70 rounded-lg px-2.5 py-1 text-[10px] font-semibold text-slate-100 z-20">
        {tiles.length > 0 && tiles.every((t) => failedTiles[t.key])
          ? 'Geo-Radar Coordinate Grid + Directory Fallback'
          : `Geo-Radar: ${viewCenter.lat.toFixed(2)}°, ${viewCenter.lng.toFixed(2)}°`}
      </div>
      <div className="absolute bottom-2 right-2 bg-white/90 rounded px-2 py-0.5 text-[10px] text-slate-600 z-20">
        Registry Radar • ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
          OpenStreetMap
        </a>{' '}
        &amp; GLEIF
      </div>
    </div>
  );
};

// Controller used inside Interactive OSM / Registry Mode
const LiveRegistryMapController: React.FC<{
  waveTriggerKey: string;
  waveNumber: number;
  productQuery: string;
  market: string;
  radiusKm: number;
  targetRole: BuyerRadarTargetRole;
  center: { lat: number; lng: number };
  learningRules: BuyerRadarLearningRules;
  places: TransientMapBuyer[];
  currentUser?: AuthUser | null;
  scope?: BuyerRadarScope;
  onWaveStart: (wave: number) => void;
  onWaveDone: (newUnique: TransientMapBuyer[], suppressedCount: number, rawCount: number, wave: number) => void;
  onWaveError: (msg: string) => void;
}> = ({
  waveTriggerKey,
  waveNumber,
  productQuery,
  market,
  radiusKm,
  targetRole,
  center,
  learningRules,
  places,
  currentUser,
  scope = 'ADMIN',
  onWaveStart,
  onWaveDone,
  onWaveError
}) => {
  const lastWaveKeyRef = useRef<string>('');
  const inFlightKeyRef = useRef<string>('');
  const rulesRef = useRef(learningRules);
  rulesRef.current = learningRules;
  const existingPlacesRef = useRef(places);
  existingPlacesRef.current = places;
  const callbacksRef = useRef({ onWaveStart, onWaveDone, onWaveError });
  callbacksRef.current = { onWaveStart, onWaveDone, onWaveError };

  useEffect(() => {
    if (!waveTriggerKey || !productQuery.trim()) return;
    if (lastWaveKeyRef.current === waveTriggerKey || inFlightKeyRef.current === waveTriggerKey) return;

    let cancelled = false;
    inFlightKeyRef.current = waveTriggerKey;
    callbacksRef.current.onWaveStart(waveNumber);

    (async () => {
      try {
        const res = await buyerRadarService.mapDiscover(
          {
            productQuery: productQuery.trim(),
            market: market.trim() || 'Dubai, United Arab Emirates',
            radiusKm,
            targetRole,
            waveNumber,
            lat: center.lat,
            lng: center.lng
          },
          currentUser,
          scope
        );
        if (cancelled) return;
        const existingIds = new Set(existingPlacesRef.current.map((p) => p.placeId));
        const newUnique: TransientMapBuyer[] = [];
        let suppressedCount = Number(res.suppressedCount || 0);

        for (const p of res.places || []) {
          if (!p?.placeId || existingIds.has(p.placeId)) continue;
          const item: TransientMapBuyer = {
            ...p,
            waveNumber
          };
          if (isSuppressedByRules(item, rulesRef.current)) {
            suppressedCount += 1;
            continue;
          }
          existingIds.add(p.placeId);
          newUnique.push(item);
        }

        lastWaveKeyRef.current = waveTriggerKey;
        callbacksRef.current.onWaveDone(newUnique, suppressedCount, (res.places || []).length, waveNumber);
      } catch (err: any) {
        if (cancelled) return;
        lastWaveKeyRef.current = waveTriggerKey;
        callbacksRef.current.onWaveError(err?.message || 'Live registry map discovery failed.');
      } finally {
        if (inFlightKeyRef.current === waveTriggerKey) inFlightKeyRef.current = '';
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [waveTriggerKey, waveNumber, productQuery, market, targetRole, radiusKm, center.lat, center.lng, currentUser, scope]);

  return null;
};

const MapInnerController: React.FC<{
  waveTriggerKey: string;
  waveNumber: number;
  productQuery: string;
  market: string;
  radiusKm: number;
  businessType: string;
  targetRole: BuyerRadarTargetRole;
  center: { lat: number; lng: number };
  learningRules: BuyerRadarLearningRules;
  places: TransientMapBuyer[];
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string | null) => void;
  onWaveStart: (wave: number) => void;
  onWaveDone: (newUnique: TransientMapBuyer[], suppressedCount: number, rawCount: number, wave: number) => void;
  onWaveError: (msg: string, isQuota?: boolean) => void;
  onFallbackToOsm: () => void;
}> = ({
  waveTriggerKey,
  waveNumber,
  productQuery,
  market,
  radiusKm,
  businessType,
  targetRole,
  center,
  learningRules,
  places,
  selectedPlaceId,
  onSelectPlace,
  onWaveStart,
  onWaveDone,
  onWaveError,
  onFallbackToOsm
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const lastWaveKeyRef = useRef<string>('');
  const inFlightKeyRef = useRef<string>('');
  const rulesRef = useRef(learningRules);
  rulesRef.current = learningRules;
  const existingPlacesRef = useRef(places);
  existingPlacesRef.current = places;

  const callbacksRef = useRef({ onWaveStart, onWaveDone, onWaveError, onFallbackToOsm });
  callbacksRef.current = { onWaveStart, onWaveDone, onWaveError, onFallbackToOsm };

  useEffect(() => {
    if (!map) return;
    if (selectedPlaceId) {
      const target = places.find((p) => p.placeId === selectedPlaceId);
      if (target) {
        map.panTo(target.location);
        if ((map.getZoom() || 4) < 10) map.setZoom(11);
        return;
      }
    }
    map.panTo(center);
  }, [map, center.lat, center.lng, selectedPlaceId]);

  useEffect(() => {
    if (!placesLib || !waveTriggerKey || !productQuery.trim()) return;
    if (lastWaveKeyRef.current === waveTriggerKey || inFlightKeyRef.current === waveTriggerKey) return;

    let cancelled = false;
    inFlightKeyRef.current = waveTriggerKey;
    callbacksRef.current.onWaveStart(waveNumber);

    const synonyms = targetRole === 'SUPPLIERS' ? SUPPLIER_WAVE_SYNONYMS : BUYER_WAVE_SYNONYMS;
    const waveRoleHint = waveNumber === 1 ? businessType.trim() : synonyms[(waveNumber - 1) % synonyms.length];
    const offset = GEO_OFFSETS[(waveNumber - 1) % GEO_OFFSETS.length];
    const scaleFactor = Math.max(0.35, Math.min(2.5, radiusKm / 100));
    const waveCenter = {
      lat: Math.max(-80, Math.min(80, center.lat + offset.dLat * scaleFactor)),
      lng: Math.max(-175, Math.min(175, center.lng + offset.dLng * scaleFactor))
    };

    const textQuery = `${productQuery.trim()} ${waveRoleHint} in ${market.trim() || 'Global'}`;
    const radiusMeters = Math.min(50000, Math.max(10000, radiusKm * 1000));

    (async () => {
      try {
        const PlaceCtor = (placesLib as any).Place;
        if (!PlaceCtor || typeof PlaceCtor.searchByText !== 'function') {
          callbacksRef.current.onFallbackToOsm();
          return;
        }

        const { places: rawPlaces = [] } = await PlaceCtor.searchByText({
          textQuery,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'websiteURI',
            'googleMapsURI',
            'primaryTypeDisplayName'
          ],
          locationBias: {
            center: waveCenter,
            radius: radiusMeters
          },
          maxResultCount: 20,
          language: 'en'
        });

        if (cancelled) return;

        const existingIds = new Set(existingPlacesRef.current.map((p) => p.placeId));
        const newUnique: TransientMapBuyer[] = [];
        let suppressedCount = 0;

        for (const p of rawPlaces) {
          const placeId = String(p?.id || '');
          if (!placeId || existingIds.has(placeId)) continue;
          const loc = p?.location;
          const lat = typeof loc?.lat === 'function' ? loc.lat() : Number(loc?.lat);
          const lng = typeof loc?.lng === 'function' ? loc.lng() : Number(loc?.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

          const addr = p?.formattedAddress ? String(p.formattedAddress) : '';
          if (/\bindia\b/i.test(addr) || /\.in\b/i.test(String(p?.websiteURI || ''))) continue;

          const item: TransientMapBuyer = {
            placeId,
            displayName: String(p?.displayName || 'Business Listing'),
            formattedAddress: addr || undefined,
            location: { lat, lng },
            websiteURI: p?.websiteURI ? String(p.websiteURI) : undefined,
            googleMapsURI: p?.googleMapsURI ? String(p.googleMapsURI) : undefined,
            primaryTypeDisplayName: p?.primaryTypeDisplayName ? String(p.primaryTypeDisplayName) : undefined,
            country: market.trim() || 'International',
            waveNumber
          };

          if (isSuppressedByRules(item, rulesRef.current)) {
            suppressedCount += 1;
            continue;
          }
          existingIds.add(placeId);
          newUnique.push(item);
        }

        lastWaveKeyRef.current = waveTriggerKey;
        const combined = [...existingPlacesRef.current, ...newUnique];
        if (map && combined.length > 0 && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
          const bounds = new google.maps.LatLngBounds();
          combined.forEach((m) => bounds.extend(m.location));
          map.fitBounds(bounds, 48);
        }
        callbacksRef.current.onWaveDone(newUnique, suppressedCount, rawPlaces.length, waveNumber);
      } catch (err: any) {
        if (cancelled) return;
        lastWaveKeyRef.current = waveTriggerKey;
        const rawMsg = String(err?.message || err || 'Google Places search failed.');
        const isQuota = /429|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|QUOTA|REQUEST_DENIED|RefererNotAllowed/i.test(rawMsg);
        if (isQuota) {
          notifyQuotaExceeded();
          callbacksRef.current.onFallbackToOsm();
          return;
        }
        callbacksRef.current.onWaveError(rawMsg, isQuota);
      } finally {
        if (inFlightKeyRef.current === waveTriggerKey) inFlightKeyRef.current = '';
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [placesLib, map, waveTriggerKey, waveNumber, productQuery, market, businessType, targetRole, radiusKm, center.lat, center.lng]);

  const activePlace = useMemo(
    () => places.find((p) => p.placeId === selectedPlaceId) || null,
    [places, selectedPlaceId]
  );

  return (
    <>
      {places.map((place, idx) => {
        const isSelected = place.placeId === selectedPlaceId;
        const isSupplier = targetRole === 'SUPPLIERS';
        return (
          <AdvancedMarker
            key={place.placeId || `${place.displayName}-${idx}`}
            position={place.location}
            title={place.displayName}
            onClick={() => onSelectPlace(place.placeId)}
            zIndex={isSelected ? 40 : 10}
          >
            <Pin
              background={isSelected ? '#EA580C' : isSupplier ? '#065F46' : '#0F294D'}
              borderColor={isSelected ? '#9A3412' : isSupplier ? '#064E3B' : '#1E3A8A'}
              glyphColor="#FFFFFF"
              scale={isSelected ? 1.2 : 0.95}
            >
              <span className="text-[10px] font-bold">{idx + 1}</span>
            </Pin>
          </AdvancedMarker>
        );
      })}

      {activePlace && (
        <InfoWindow
          position={activePlace.location}
          onCloseClick={() => onSelectPlace(null)}
          maxWidth={270}
        >
          <div className="p-1 text-slate-900">
            <p className="text-sm font-bold leading-snug text-[#0F294D]">{activePlace.displayName}</p>
            <p className="text-[10px] font-semibold text-slate-500">
              Wave #{activePlace.waveNumber} • {targetRole === 'SUPPLIERS' ? 'Supplier Candidate' : 'Buyer Candidate'}
            </p>
            {activePlace.primaryTypeDisplayName && (
              <p className="text-[11px] font-medium text-orange-700 mt-0.5">
                {activePlace.primaryTypeDisplayName}
              </p>
            )}
            {activePlace.formattedAddress && (
              <p className="text-xs text-slate-600 mt-1">{activePlace.formattedAddress}</p>
            )}
            <div className="flex flex-wrap gap-2 mt-2 text-xs">
              {activePlace.websiteURI && (
                <a
                  href={activePlace.websiteURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                >
                  <Globe className="w-3 h-3" /> Website
                </a>
              )}
              {activePlace.googleMapsURI && (
                <a
                  href={activePlace.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" /> Google Maps
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const BuyerRadarMapPane: React.FC<BuyerRadarMapPaneProps> = ({
  searchTriggerId,
  productQuery,
  market,
  radiusKm,
  businessType,
  targetRole,
  center,
  learningRules,
  pipelineLeads = [],
  currentUser,
  scope = 'ADMIN',
  onPlacesDiscovered,
  onSavePlaceLead,
  onRejectPlaceLead,
  onSwitchToWebSearch,
  onResetSearch
}) => {
  const mapsApiKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [useOsmFallback, setUseOsmFallback] = useState(!mapsApiKey);
  const [places, setPlaces] = useState<TransientMapBuyer[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [totalSuppressed, setTotalSuppressed] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [rejectPopoverId, setRejectPopoverId] = useState<string | null>(null);
  const [negKeyword, setNegKeyword] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [waveNumber, setWaveNumber] = useState(0);
  const [waveTriggerKey, setWaveTriggerKey] = useState('');
  const [autoDeepScanRemaining, setAutoDeepScanRemaining] = useState(0);
  const lastSearchTriggerRef = useRef(0);

  const fallbackEntities = useMemo(() => {
    const roleFiltered = (pipelineLeads || []).filter((l) => {
      if (!l || l.status === 'REJECTED') return false;
      const ctry = String(l.country || '').toLowerCase();
      if (/\bindia\b/i.test(ctry) || /\.in\b/i.test(String(l.website || ''))) return false;
      return (l.targetRole || 'BUYERS') === targetRole;
    });
    const pool = roleFiltered.length > 0
      ? roleFiltered
      : (pipelineLeads || []).filter((l) => l && l.status !== 'REJECTED' && !/\bindia\b/i.test(String(l.country || '')));
    const seen = new Set<string>();
    const deduped: BuyerRadarLead[] = [];
    for (const item of pool) {
      const sig = `${String(item.companyName || '').toLowerCase().trim()}::${String(item.country || '').toLowerCase().trim()}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      deduped.push(item);
      if (deduped.length >= 6) break;
    }
    return deduped;
  }, [pipelineLeads, targetRole]);

  // Switch cleanly to interactive OSM Radar if Google Maps auth fails or quota is exceeded
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevAuthFail = (window as any).gm_authFailure;
    (window as any).gm_authFailure = () => {
      setUseOsmFallback(true);
      if (typeof prevAuthFail === 'function') prevAuthFail();
    };
    const onQuota = () => setUseOsmFallback(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuota);
      (window as any).gm_authFailure = prevAuthFail;
    };
  }, []);

  // Reset results when user launches a fresh primary search
  useEffect(() => {
    if (searchTriggerId === 0 || searchTriggerId === lastSearchTriggerRef.current) return;
    lastSearchTriggerRef.current = searchTriggerId;
    setPlaces([]);
    setTotalSuppressed(0);
    setSelectedPlaceId(null);
    setSearchError(null);
    setHasSearchedOnce(true);
    setWaveNumber(1);
    setAutoDeepScanRemaining(0);
    setWaveTriggerKey(`${searchTriggerId}|w1|${targetRole}|${productQuery}|${market}|${center.lat.toFixed(2)}`);
  }, [searchTriggerId, targetRole, productQuery, market, center.lat]);

  const launchNextWave = (autoCount = 0) => {
    if (isSearching || !productQuery.trim()) return;
    const nextWave = Math.max(1, waveNumber + 1);
    setSearchError(null);
    setHasSearchedOnce(true);
    setWaveNumber(nextWave);
    if (autoCount > 0) setAutoDeepScanRemaining(autoCount - 1);
    setWaveTriggerKey(`${searchTriggerId}|w${nextWave}|${Date.now()}`);
  };

  const handleWaveDone = (newUnique: TransientMapBuyer[], suppressed: number, _rawCount: number, wave: number) => {
    setIsSearching(false);
    if (newUnique.length > 0) {
      setPlaces((prev) => [...prev, ...newUnique]);
      setSelectedPlaceId((cur) => cur || newUnique[0].placeId);
    }
    setTotalSuppressed((prev) => prev + suppressed);
    onPlacesDiscovered(newUnique, suppressed, wave);

    if (autoDeepScanRemaining > 0) {
      setTimeout(() => {
        setAutoDeepScanRemaining((rem) => {
          if (rem <= 0) return 0;
          const nextW = wave + 1;
          setWaveNumber(nextW);
          setWaveTriggerKey(`${searchTriggerId}|w${nextW}|${Date.now()}`);
          return rem - 1;
        });
      }, 650);
    }
  };

  const roleNoun = targetRole === 'SUPPLIERS' ? 'suppliers' : 'buyers';
  const usingGoogleMaps = Boolean(mapsApiKey) && !useOsmFallback;

  return (
    <div className="space-y-3">
      {/* Multi-Wave Deep Scan Control Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-700 flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-[#0F294D]">
            {places.length} unique {roleNoun} loaded
          </span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-bold text-[11px]">
            {usingGoogleMaps ? 'Google Maps Places' : 'Interactive OSM + GLEIF Radar'}
          </span>
          {waveNumber > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#0F294D] font-bold text-[11px]">
              Wave {waveNumber}
            </span>
          )}
          {totalSuppressed > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-semibold text-[11px]">
              <Filter className="w-3 h-3" /> {totalSuppressed} auto-filtered
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {autoDeepScanRemaining > 0 && (
            <button
              type="button"
              onClick={() => setAutoDeepScanRemaining(0)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
            >
              <StopCircle className="w-3.5 h-3.5" /> Stop Auto-Scan ({autoDeepScanRemaining} left)
            </button>
          )}
          {onSwitchToWebSearch && (
            <button
              type="button"
              onClick={onSwitchToWebSearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F294D] text-xs font-bold cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" /> Live Tenders
            </button>
          )}
          <button
            type="button"
            disabled={isSearching || !productQuery.trim()}
            onClick={() => launchNextWave(0)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F294D] hover:bg-[#1a3d6d] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSearching ? 'animate-spin' : ''}`} />
            Scan Next Wave (+20 more)
          </button>
          <button
            type="button"
            disabled={isSearching || !productQuery.trim()}
            onClick={() => launchNextWave(4)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Keep Searching (4-Wave Deep Scan)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Map Column */}
        <div className="lg:col-span-7 flex flex-col gap-2">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 h-[420px] lg:h-[560px]">
            {usingGoogleMaps ? (
              <APIProvider apiKey={mapsApiKey} libraries={['marker', 'places']} language="en">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={center}
                  defaultZoom={5}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  className="w-full h-full"
                >
                  <MapInnerController
                    waveTriggerKey={waveTriggerKey}
                    waveNumber={waveNumber}
                    productQuery={productQuery}
                    market={market}
                    radiusKm={radiusKm}
                    businessType={businessType}
                    targetRole={targetRole}
                    center={center}
                    learningRules={learningRules}
                    places={places}
                    selectedPlaceId={selectedPlaceId}
                    onSelectPlace={setSelectedPlaceId}
                    onWaveStart={() => {
                      setIsSearching(true);
                      setSearchError(null);
                    }}
                    onWaveDone={handleWaveDone}
                    onWaveError={(msg) => {
                      setIsSearching(false);
                      setAutoDeepScanRemaining(0);
                      setSearchError(msg);
                    }}
                    onFallbackToOsm={() => {
                      setIsSearching(false);
                      setUseOsmFallback(true);
                    }}
                  />
                </GoogleMap>
              </APIProvider>
            ) : (
              <>
                <LiveRegistryMapController
                  waveTriggerKey={waveTriggerKey}
                  waveNumber={waveNumber}
                  productQuery={productQuery}
                  market={market}
                  radiusKm={radiusKm}
                  targetRole={targetRole}
                  center={center}
                  learningRules={learningRules}
                  places={places}
                  currentUser={currentUser}
                  scope={scope}
                  onWaveStart={() => {
                    setIsSearching(true);
                    setSearchError(null);
                  }}
                  onWaveDone={handleWaveDone}
                  onWaveError={(msg) => {
                    setIsSearching(false);
                    setAutoDeepScanRemaining(0);
                    setSearchError(msg);
                  }}
                />
                <InteractiveOsmRadarMap
                  center={center}
                  radiusKm={radiusKm}
                  places={places}
                  targetRole={targetRole}
                  selectedPlaceId={selectedPlaceId}
                  onSelectPlace={setSelectedPlaceId}
                />
              </>
            )}

            {isSearching && (
              <div className="absolute top-3 left-3 bg-white/95 backdrop-blur border border-slate-200 shadow-sm rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#0F294D] z-30">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EA580C]" />
                Deep scanning Wave {waveNumber} for non-India {roleNoun}…
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#0F294D]" />
              {usingGoogleMaps
                ? 'Google Maps listings stay private inside your CRM (stores Place ID references & workflow notes only).'
                : 'Interactive OSM + GLEIF Registry Radar strictly excludes India & third-party directories automatically.'}
            </span>
            {usingGoogleMaps && (
              <a
                href="https://maps.google.com/help/terms_maps/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 hover:underline font-medium"
              >
                Google Maps Terms
              </a>
            )}
          </div>
        </div>

        {/* Results List Column */}
        <div className="lg:col-span-5 flex flex-col gap-3 max-h-[590px] overflow-y-auto pr-1">
          {searchError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
              <button
                type="button"
                onClick={() => launchNextWave(0)}
                className="shrink-0 inline-flex items-center gap-1 font-bold text-red-700 hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Try Next Wave
              </button>
            </div>
          )}

          {places.length === 0 && !isSearching && !searchError && hasSearchedOnce && (
            <div className="bg-amber-50/60 border border-dashed border-amber-300 rounded-2xl p-6 text-center space-y-3">
              <MapPin className="w-8 h-8 text-amber-500 mx-auto" />
              <div>
                <p className="text-sm font-bold text-[#0F294D]">
                  No matching live {roleNoun} returned for &ldquo;{productQuery}&rdquo; in {market}
                </p>
                <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto">
                  Try broadening the market city/country, switching to Live Tenders web scan, or reset to view saved pipeline contacts.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHasSearchedOnce(false);
                    setWaveNumber(0);
                    setWaveTriggerKey('');
                    onResetSearch?.();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#0F294D] hover:bg-slate-50 cursor-pointer"
                >
                  Reset Search
                </button>
                {onSwitchToWebSearch && (
                  <button
                    type="button"
                    onClick={onSwitchToWebSearch}
                    className="px-3 py-1.5 rounded-xl bg-[#EA580C] text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
                  >
                    Switch to Live Tenders
                  </button>
                )}
              </div>
            </div>
          )}

          {places.length === 0 && !isSearching && !searchError && !hasSearchedOnce && (
            fallbackEntities.length > 0 ? (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-[#0F294D]">
                      Fallback Directory • {fallbackEntities.length} Verified Pipeline {targetRole === 'SUPPLIERS' ? 'Suppliers' : 'Buyers'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Maps key optional — run live OSM/GLEIF scan anytime or inspect saved contacts below.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchNextWave(0)}
                    disabled={isSearching || !productQuery.trim()}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#0F294D] text-white text-[11px] font-bold hover:bg-[#1a3d6d] cursor-pointer disabled:opacity-50"
                  >
                    Live Scan
                  </button>
                </div>

                {fallbackEntities.map((lead, idx) => (
                  <div
                    key={lead.id || idx}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 bg-[#0F294D] text-white">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-[#0F294D] leading-snug truncate">
                            {lead.companyName}
                          </h4>
                          <p className="text-[11px] font-semibold text-slate-500 mt-0.5 truncate">
                            {lead.country} • {lead.category || lead.productQuery}
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                        {lead.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                      <span className="text-slate-500 truncate">
                        Query: <strong className="text-slate-700">{lead.productQuery}</strong>
                      </span>
                      {lead.website && (
                        <a
                          href={lead.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline shrink-0"
                        >
                          <Globe className="w-3 h-3" /> Website
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center">
                <MapPin className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-bold text-[#0F294D]">
                  Ready for continuous {targetRole === 'SUPPLIERS' ? 'supplier' : 'buyer'} discovery
                </p>
                <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto">
                  Click <strong>Find Live {targetRole === 'SUPPLIERS' ? 'Suppliers' : 'Buyers'}</strong>, then click <strong>Keep Searching (4-Wave Deep Scan)</strong> to discover verified non-Indian trade entities on the interactive radar map.
                </p>
              </div>
            )
          )}

          {places.map((place, idx) => {
            const isSelected = place.placeId === selectedPlaceId;
            const isSaved = Boolean(savedIds[place.placeId]);
            const isRejectOpen = rejectPopoverId === place.placeId;
            const isBusy = busyId === place.placeId;

            return (
              <div
                key={place.placeId || idx}
                onClick={() => setSelectedPlaceId(place.placeId)}
                className={`rounded-2xl border p-3.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#EA580C] bg-orange-50/40 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? 'bg-[#EA580C] text-white'
                          : targetRole === 'SUPPLIERS'
                            ? 'bg-emerald-800 text-white'
                            : 'bg-[#0F294D] text-white'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-[#0F294D] leading-snug truncate">
                        {place.displayName}
                      </h4>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-bold text-slate-500">Wave #{place.waveNumber}</span>
                        {place.primaryTypeDisplayName && (
                          <span className="text-[11px] font-semibold text-orange-700">
                            • {place.primaryTypeDisplayName}
                          </span>
                        )}
                      </div>
                      {place.formattedAddress && (
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{place.formattedAddress}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isBusy || isSaved}
                    onClick={async (e) => {
                      e.stopPropagation();
                      setBusyId(place.placeId);
                      try {
                        await onSavePlaceLead(place, true);
                        setSavedIds((prev) => ({ ...prev, [place.placeId]: true }));
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#0F294D] hover:bg-[#1a3d6d] text-white'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5" /> Save &amp; Approve
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRejectPopoverId(isRejectOpen ? null : place.placeId);
                      setNegKeyword('');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 cursor-pointer"
                  >
                    <ThumbsDown className="w-3.5 h-3.5" /> Wrong Fit
                  </button>

                  {place.websiteURI && (
                    <a
                      href={place.websiteURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 hover:underline ml-auto"
                    >
                      <Globe className="w-3.5 h-3.5" /> Site
                    </a>
                  )}

                  {place.googleMapsURI && (
                    <a
                      href={place.googleMapsURI}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Registry
                    </a>
                  )}
                </div>

                {isRejectOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 p-3 rounded-xl bg-red-50/70 border border-red-200 space-y-2"
                  >
                    <p className="text-[11px] font-bold text-red-900">
                      Why is this wrong fit? (Auto-learns to hide similar results)
                    </p>
                    <input
                      type="text"
                      value={negKeyword}
                      onChange={(e) => setNegKeyword(e.target.value)}
                      placeholder="Optional keyword to suppress (e.g., boutique, repair)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-xs text-slate-800"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {REJECT_REASON_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(place.placeId);
                            try {
                              await onRejectPlaceLead(place, tag, negKeyword.trim() || undefined);
                              setPlaces((prev) => prev.filter((item) => item.placeId !== place.placeId));
                              setRejectPopoverId(null);
                              if (selectedPlaceId === place.placeId) setSelectedPlaceId(null);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="px-2.5 py-1 rounded-md bg-white border border-red-300 text-[11px] font-bold text-red-800 hover:bg-red-600 hover:text-white cursor-pointer"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
