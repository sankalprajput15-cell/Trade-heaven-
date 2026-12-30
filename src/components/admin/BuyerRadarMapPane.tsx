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
  StopCircle
} from 'lucide-react';
import {
  type BuyerRadarLearningRules,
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
  onPlacesDiscovered: (places: TransientMapBuyer[], suppressedCount: number, waveNumber: number) => void;
  onSavePlaceLead: (place: TransientMapBuyer, autoApprove: boolean) => Promise<void>;
  onRejectPlaceLead: (place: TransientMapBuyer, reasonTag: string, negativeKeyword?: string) => Promise<void>;
  onSwitchToWebSearch?: () => void;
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
  onWaveError
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const lastWaveKeyRef = useRef<string>('');
  const inFlightKeyRef = useRef<string>('');
  const rulesRef = useRef(learningRules);
  rulesRef.current = learningRules;
  const existingPlacesRef = useRef(places);
  existingPlacesRef.current = places;

  const callbacksRef = useRef({ onWaveStart, onWaveDone, onWaveError });
  callbacksRef.current = { onWaveStart, onWaveDone, onWaveError };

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
          throw new Error('Places API (New) Place.searchByText is unavailable.');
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

          const item: TransientMapBuyer = {
            placeId,
            displayName: String(p?.displayName || 'Business Listing'),
            formattedAddress: p?.formattedAddress ? String(p.formattedAddress) : undefined,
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
        const isQuota = /429|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED|QUOTA/i.test(rawMsg);
        if (isQuota) notifyQuotaExceeded();
        callbacksRef.current.onWaveError(
          isQuota
            ? 'Google Maps Places quota reached — deep scan stopped automatically. Please wait before scanning more.'
            : rawMsg,
          isQuota
        );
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
  onPlacesDiscovered,
  onSavePlaceLead,
  onRejectPlaceLead,
  onSwitchToWebSearch
}) => {
  const mapsApiKey = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [places, setPlaces] = useState<TransientMapBuyer[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [totalSuppressed, setTotalSuppressed] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [rejectPopoverId, setRejectPopoverId] = useState<string | null>(null);
  const [negKeyword, setNegKeyword] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Continuous multi-wave state
  const [waveNumber, setWaveNumber] = useState(0);
  const [waveTriggerKey, setWaveTriggerKey] = useState('');
  const [autoDeepScanRemaining, setAutoDeepScanRemaining] = useState(0);
  const lastSearchTriggerRef = useRef(0);

  // Reset results when user launches a fresh primary search
  useEffect(() => {
    if (searchTriggerId === 0 || searchTriggerId === lastSearchTriggerRef.current) return;
    lastSearchTriggerRef.current = searchTriggerId;
    setPlaces([]);
    setTotalSuppressed(0);
    setSelectedPlaceId(null);
    setSearchError(null);
    setWaveNumber(1);
    setAutoDeepScanRemaining(0);
    setWaveTriggerKey(`${searchTriggerId}|w1|${targetRole}|${productQuery}|${market}|${center.lat.toFixed(2)}`);
  }, [searchTriggerId, targetRole, productQuery, market, center.lat]);

  const launchNextWave = (autoCount = 0) => {
    if (isSearching || !productQuery.trim()) return;
    const nextWave = Math.max(1, waveNumber + 1);
    setSearchError(null);
    setWaveNumber(nextWave);
    if (autoCount > 0) setAutoDeepScanRemaining(autoCount - 1);
    setWaveTriggerKey(`${searchTriggerId}|w${nextWave}|${Date.now()}`);
  };

  if (!mapsApiKey) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-amber-900">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm">Interactive Map Unavailable (API Key Not Set)</h4>
              <p className="text-xs mt-1 text-amber-800 max-w-2xl">
                To load live Google Maps pins on this domain, set <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">VITE_GOOGLE_MAPS_API_KEY</code> in your build environment before rebuilding. You can still run Live Web Search, review your Saved Pipeline, and manage Auto-Learning Rules right now.
              </p>
            </div>
          </div>
          {onSwitchToWebSearch && (
            <button
              type="button"
              onClick={onSwitchToWebSearch}
              className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F294D] hover:bg-[#1a3d6d] px-4 py-2 text-xs font-bold text-white cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Switch to Live Web Search
            </button>
          )}
        </div>
      </div>
    );
  }

  const roleNoun = targetRole === 'SUPPLIERS' ? 'suppliers' : 'buyers';

  return (
    <div className="space-y-3">
      {/* Multi-Wave Deep Scan Control Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-700 flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-[#0F294D]">
            {places.length} unique {roleNoun} loaded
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
                  onWaveDone={(newUnique, suppressed, _rawCount, wave) => {
                    setIsSearching(false);
                    if (newUnique.length > 0) {
                      setPlaces((prev) => [...prev, ...newUnique]);
                      setSelectedPlaceId((cur) => cur || newUnique[0].placeId);
                    }
                    setTotalSuppressed((prev) => prev + suppressed);
                    onPlacesDiscovered(newUnique, suppressed, wave);

                    // Chain next wave smoothly when Auto Deep-Scan is active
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
                  }}
                  onWaveError={(msg) => {
                    setIsSearching(false);
                    setAutoDeepScanRemaining(0);
                    setSearchError(msg);
                  }}
                />
              </GoogleMap>
            </APIProvider>

            {isSearching && (
              <div className="absolute top-3 left-3 bg-white/95 backdrop-blur border border-slate-200 shadow-sm rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-[#0F294D]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EA580C]" />
                Deep scanning Wave {waveNumber} for more {roleNoun}…
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#0F294D]" />
              Google Maps listings stay private inside your CRM (stores Place ID references &amp; workflow notes only).
            </span>
            <a
              href="https://maps.google.com/help/terms_maps/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline font-medium"
            >
              Google Maps Terms
            </a>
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

          {places.length === 0 && !isSearching && !searchError && (
            <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center">
              <MapPin className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-[#0F294D]">
                Ready for continuous {targetRole === 'SUPPLIERS' ? 'supplier' : 'buyer'} discovery
              </p>
              <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto">
                Click <strong>Find Live {targetRole === 'SUPPLIERS' ? 'Suppliers' : 'Buyers'}</strong>, then click <strong>Keep Searching (4-Wave Deep Scan)</strong> to pull 60–80+ unique results across expanded roles &amp; hubs.
              </p>
            </div>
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
                      <ExternalLink className="w-3.5 h-3.5" /> Maps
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
