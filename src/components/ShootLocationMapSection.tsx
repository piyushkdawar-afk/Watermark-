import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  MapCameraChangedEvent,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, LocateFixed, MapPin, Search } from 'lucide-react';
import {
  isMapsQuotaError,
  useAutocompleteSuggestions,
} from '../hooks/useAutocompleteSuggestions';
import { formatCoordinates } from '../utils/exifGps';

export interface ShootLocationPin {
  lat: number;
  lng: number;
  label: string;
  address?: string;
  googleMapsURI?: string;
  source: 'exif' | 'search' | 'manual' | 'geolocation';
}

interface NearbyScenicPlace {
  id: string;
  name: string;
  address?: string;
  position: google.maps.LatLngLiteral;
  googleMapsURI?: string;
  primaryType?: string;
}

type MapSurfaceMode = 'terrain' | 'hybrid' | 'roadmap';

interface ShootLocationMapSectionProps {
  pinnedLocation: ShootLocationPin | null;
  onPinLocation: (pin: ShootLocationPin) => void;
  onClearPin: () => void;
  exifStatusMessage: string | null;
}

const DEFAULT_WORLD_VIEW = {
  center: { lat: 20.5937, lng: 78.9629 },
  zoom: 4,
};

function NearbyMarkerItem({
  place,
  isSelected,
  onSelect,
  onPinHere,
  onCloseInfo,
}: {
  place: NearbyScenicPlace;
  isSelected: boolean;
  onSelect: () => void;
  onPinHere: () => void;
  onCloseInfo: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.position}
        title={place.name}
        onClick={onSelect}
        zIndex={isSelected ? 500 : 100}
      >
        <Pin
          background={isSelected ? '#E5A93C' : '#26262B'}
          borderColor={isSelected ? '#FFF3D1' : '#A3A19C'}
          glyphColor={isSelected ? '#0B0B0C' : '#F2F1EE'}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} pixelOffset={[0, -6]}>
          <div className="p-1 max-w-[230px] text-[#0B0B0C] space-y-1.5">
            <p className="text-xs font-semibold leading-snug">{place.name}</p>
            {place.address && (
              <p className="text-[11px] text-[#4B4A46] leading-snug">{place.address}</p>
            )}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onPinHere}
                className="text-[11px] font-semibold text-[#9A6300] hover:underline"
              >
                Set as Shoot Pin
              </button>
              {place.googleMapsURI && (
                <a
                  href={place.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-medium text-[#2563EB] hover:underline"
                >
                  Google Maps
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function InteractiveMapWorkspace({
  pinnedLocation,
  onPinLocation,
  onClearPin,
  exifStatusMessage,
}: ShootLocationMapSectionProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const loadingStatus = useApiLoadingStatus();

  const [mapType, setMapType] = useState<MapSurfaceMode>('terrain');
  const [cameraCenter, setCameraCenter] = useState<google.maps.LatLngLiteral>(
    pinnedLocation
      ? { lat: pinnedLocation.lat, lng: pinnedLocation.lng }
      : DEFAULT_WORLD_VIEW.center
  );
  const [cameraZoom, setCameraZoom] = useState<number>(
    pinnedLocation ? 13 : DEFAULT_WORLD_VIEW.zoom
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [searchStatusError, setSearchStatusError] = useState<string | null>(null);
  const [isLocatingUser, setIsLocatingUser] = useState(false);

  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyScenicPlace[]>([]);
  const [selectedNearbyId, setSelectedNearbyId] = useState<string | null>(null);
  const [isSearchingNearby, setIsSearchingNearby] = useState(false);
  const [nearbyMessage, setNearbyMessage] = useState<string | null>(null);

  const [shootMarkerRef, shootMarker] = useAdvancedMarkerRef();
  const [shootInfoOpen, setShootInfoOpen] = useState(false);

  const lastCenteredPinRef = useRef<string | null>(null);

  const { suggestions, isLoading: isFetchingSuggestions, error: autocompleteError, retry, resetSession } =
    useAutocompleteSuggestions(searchQuery);

  // Pan/zoom smoothly when a new external pin arrives (e.g., EXIF GPS photo loaded)
  useEffect(() => {
    if (!pinnedLocation) return;
    const pinKey = `${pinnedLocation.lat},${pinnedLocation.lng},${pinnedLocation.source}`;
    if (lastCenteredPinRef.current === pinKey) return;
    lastCenteredPinRef.current = pinKey;

    setCameraCenter({ lat: pinnedLocation.lat, lng: pinnedLocation.lng });
    setCameraZoom((prev) => (prev < 12 ? 13 : prev));
    if (map) {
      map.panTo({ lat: pinnedLocation.lat, lng: pinnedLocation.lng });
    }
  }, [pinnedLocation, map]);

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    setCameraCenter(ev.detail.center);
    setCameraZoom(ev.detail.zoom);
  }, []);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    setSearchStatusError(null);
    const place = suggestion.placePrediction.toPlace();
    try {
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport', 'googleMapsURI'],
      });
      if (!place.location) {
        setSearchStatusError('Selected place has no map coordinates.');
        return;
      }
      const lat = place.location.lat();
      const lng = place.location.lng();
      const newPin: ShootLocationPin = {
        lat,
        lng,
        label: place.displayName || suggestion.placePrediction.text.text,
        address: place.formattedAddress || undefined,
        googleMapsURI: place.googleMapsURI || undefined,
        source: 'search',
      };
      onPinLocation(newPin);
      setCameraCenter({ lat, lng });
      setCameraZoom(14);
      if (map && place.viewport) {
        map.fitBounds(place.viewport);
      }
      setSearchQuery('');
      setShootInfoOpen(true);
      resetSession();
    } catch (err: unknown) {
      if (isMapsQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setSearchStatusError('Could not load details for that place.');
    }
  };

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;
      onPinLocation({
        lat: Number(latLng.lat.toFixed(6)),
        lng: Number(latLng.lng.toFixed(6)),
        label: 'Custom Shoot Pin',
        source: 'manual',
      });
      setSelectedNearbyId(null);
      setShootInfoOpen(true);
    },
    [onPinLocation]
  );

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setSearchStatusError('Browser geolocation is unavailable in this session.');
      return;
    }
    setIsLocatingUser(true);
    setSearchStatusError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onPinLocation({
          lat,
          lng,
          label: 'Current Device Location',
          source: 'geolocation',
        });
        setCameraCenter({ lat, lng });
        setCameraZoom(14);
        setShootInfoOpen(true);
        setIsLocatingUser(false);
      },
      () => {
        setSearchStatusError('Location permission denied or unavailable.');
        setIsLocatingUser(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleFindNearbySpots = async () => {
    if (!placesLib) return;
    const center = pinnedLocation
      ? { lat: pinnedLocation.lat, lng: pinnedLocation.lng }
      : cameraCenter;

    setIsSearchingNearby(true);
    setNearbyMessage(null);
    setSelectedNearbyId(null);

    try {
      const { Place, SearchNearbyRankPreference } = placesLib;
      const { places } = await Place.searchNearby({
        fields: [
          'id',
          'displayName',
          'location',
          'formattedAddress',
          'googleMapsURI',
          'primaryTypeDisplayName',
        ],
        locationRestriction: {
          center,
          radius: 15000,
        },
        includedPrimaryTypes: ['park', 'tourist_attraction'],
        maxResultCount: 6,
        rankPreference: SearchNearbyRankPreference.POPULARITY,
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      });

      const mapped: NearbyScenicPlace[] = (places ?? [])
        .filter((p) => Boolean(p.location))
        .map((p) => ({
          id: p.id || `${p.location!.lat()}-${p.location!.lng()}`,
          name: p.displayName || 'Scenic Spot',
          address: p.formattedAddress || undefined,
          position: {
            lat: p.location!.lat(),
            lng: p.location!.lng(),
          },
          googleMapsURI: p.googleMapsURI || undefined,
          primaryType: p.primaryTypeDisplayName || undefined,
        }));

      setNearbyPlaces(mapped);
      if (mapped.length === 0) {
        setNearbyMessage('No parks or landmarks found within 15 km of the current pin.');
      } else {
        setNearbyMessage(`Found ${mapped.length} nearby scenic locations.`);
      }
    } catch (err: unknown) {
      if (isMapsQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setNearbyMessage('Unable to fetch nearby scenic locations right now.');
    } finally {
      setIsSearchingNearby(false);
    }
  };

  if (
    loadingStatus === APILoadingStatus.AUTH_FAILURE ||
    loadingStatus === APILoadingStatus.FAILED
  ) {
    return (
      <div className="rounded-xl border border-white/[0.1] bg-[#121214] p-8 text-center space-y-2">
        <p className="text-sm font-medium text-[#F2F1EE]">Google Maps could not initialize</p>
        <p className="text-xs text-[#9B9892]">
          Verify your Google Maps Platform API key restrictions or quota in your Cloud Console.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Interactive Google Map Canvas */}
      <div className="lg:col-span-8 space-y-3">
        {/* Map Top Toolbar: Search + Surface Style */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <label htmlFor="places-location-search" className="sr-only">
              Search shoot location or waterfall
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#8E8C87] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="places-location-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search a waterfall, park, or address…"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#141416] border border-white/[0.1] text-sm text-[#F2F1EE] placeholder:text-[#7A7873] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            {/* Autocomplete Suggestions Dropdown */}
            {suggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Place suggestions"
                className="absolute left-0 right-0 mt-1.5 z-30 rounded-lg bg-[#141416] border border-white/[0.12] shadow-2xl divide-y divide-white/[0.06] overflow-hidden"
              >
                {suggestions.map((suggestion) => {
                  const pred = suggestion.placePrediction;
                  if (!pred) return null;
                  return (
                    <li key={pred.placeId || pred.text.text}>
                      <button
                        type="button"
                        onClick={() => void handleSelectSuggestion(suggestion)}
                        className="w-full text-left px-4 py-2.5 text-xs text-[#E5E3DD] hover:bg-white/[0.06] transition-colors flex items-center gap-2.5"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" aria-hidden="true" />
                        <span className="truncate">{pred.text.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {isFetchingSuggestions && (
              <p className="mt-1 text-[11px] text-[#8E8C87]">Searching Google Maps…</p>
            )}
            {autocompleteError && (
              <div role="alert" className="mt-1.5 flex items-center gap-2 text-xs text-amber-300">
                <span>Place search failed.</span>
                <button
                  type="button"
                  onClick={retry}
                  className="underline font-medium hover:text-amber-200"
                >
                  Retry
                </button>
              </div>
            )}
            {searchStatusError && (
              <p role="alert" className="mt-1.5 text-xs text-amber-300">
                {searchStatusError}
              </p>
            )}
          </div>

          {/* Map Type Segmented Switch */}
          <div
            role="group"
            aria-label="Map surface style"
            className="inline-flex items-center p-1 rounded-lg bg-[#141416] border border-white/[0.08] shrink-0 self-start sm:self-auto"
          >
            {(
              [
                { id: 'terrain', label: 'Terrain' },
                { id: 'hybrid', label: 'Satellite' },
                { id: 'roadmap', label: 'Road' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={mapType === mode.id}
                onClick={() => setMapType(mode.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mapType === mode.id
                    ? 'bg-[#28282D] text-[#F2F1EE]'
                    : 'text-[#8E8C87] hover:text-[#F2F1EE]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Explicit Height Map Container (prevents CF2 0x0 collapse) */}
        <div
          data-testid="google-map-container"
          className="w-full h-[440px] sm:h-[480px] rounded-xl overflow-hidden border border-white/[0.1] bg-[#141416]"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={cameraCenter}
            zoom={cameraZoom}
            mapTypeId={mapType}
            onCameraChanged={handleCameraChanged}
            onClick={handleMapClick}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {pinnedLocation && (
              <>
                <AdvancedMarker
                  ref={shootMarkerRef}
                  position={{ lat: pinnedLocation.lat, lng: pinnedLocation.lng }}
                  title={pinnedLocation.label}
                  onClick={() => setShootInfoOpen(true)}
                  zIndex={900}
                >
                  <Pin background="#E5A93C" borderColor="#FFF3D1" glyphColor="#0B0B0C" />
                </AdvancedMarker>

                {shootInfoOpen && shootMarker && (
                  <InfoWindow
                    anchor={shootMarker}
                    onCloseClick={() => setShootInfoOpen(false)}
                    pixelOffset={[0, -6]}
                  >
                    <div className="p-1 max-w-[230px] text-[#0B0B0C] space-y-1">
                      <p className="text-xs font-semibold">{pinnedLocation.label}</p>
                      <p className="text-[11px] font-mono text-[#4B4A46]">
                        {formatCoordinates(pinnedLocation.lat, pinnedLocation.lng)}
                      </p>
                      {pinnedLocation.address && (
                        <p className="text-[11px] text-[#4B4A46]">{pinnedLocation.address}</p>
                      )}
                      {pinnedLocation.googleMapsURI && (
                        <a
                          href={pinnedLocation.googleMapsURI}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block pt-0.5 text-[11px] font-medium text-[#2563EB] hover:underline"
                        >
                          Open in Google Maps
                        </a>
                      )}
                    </div>
                  </InfoWindow>
                )}
              </>
            )}

            {nearbyPlaces.map((place) => (
              <NearbyMarkerItem
                key={place.id}
                place={place}
                isSelected={selectedNearbyId === place.id}
                onSelect={() => setSelectedNearbyId(place.id)}
                onCloseInfo={() => setSelectedNearbyId(null)}
                onPinHere={() => {
                  onPinLocation({
                    lat: place.position.lat,
                    lng: place.position.lng,
                    label: place.name,
                    address: place.address,
                    googleMapsURI: place.googleMapsURI,
                    source: 'search',
                  });
                  setSelectedNearbyId(null);
                  setShootInfoOpen(true);
                }}
              />
            ))}
          </GoogleMap>
        </div>
      </div>

      {/* Right: Pin Details & Scouting Actions */}
      <div className="lg:col-span-4 space-y-6">
        <div className="rounded-xl border border-white/[0.08] bg-[#121214] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#8E8C87]">Active Shoot Pin</p>
              <h3 className="text-base font-semibold text-[#F2F1EE] mt-0.5">
                {pinnedLocation ? pinnedLocation.label : 'No location pinned yet'}
              </h3>
            </div>
            {pinnedLocation && (
              <button
                type="button"
                onClick={() => {
                  onClearPin();
                  setShootInfoOpen(false);
                }}
                className="text-xs text-[#8E8C87] hover:text-[#F2F1EE] transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>

          {pinnedLocation ? (
            <dl className="divide-y divide-white/[0.08] border-y border-white/[0.08] text-xs">
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <dt className="text-[#8E8C87]">Coordinates</dt>
                <dd className="font-mono text-[#E5E3DD] tabular-nums text-right">
                  {formatCoordinates(pinnedLocation.lat, pinnedLocation.lng)}
                </dd>
              </div>
              {pinnedLocation.address && (
                <div className="py-2.5 flex items-baseline justify-between gap-3">
                  <dt className="text-[#8E8C87] shrink-0">Address</dt>
                  <dd className="text-[#D8D6D0] text-right">{pinnedLocation.address}</dd>
                </div>
              )}
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <dt className="text-[#8E8C87]">Source</dt>
                <dd className="text-[#D8D6D0] capitalize">{pinnedLocation.source}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-[#9B9892] leading-relaxed">
              Search a waterfall or park above, click anywhere on the map to drop a pin, or open a
              geotagged JPEG photo to load its EXIF coordinates automatically.
            </p>
          )}

          {exifStatusMessage && (
            <p className="text-[11px] text-[#A3A19C] leading-relaxed">{exifStatusMessage}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={isLocatingUser}
              className="w-full py-2.5 px-4 rounded-lg border border-white/[0.12] hover:bg-white/[0.06] text-xs font-medium text-[#F2F1EE] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#E5A93C]" aria-hidden="true" />
              <span>{isLocatingUser ? 'Locating…' : 'Use My Current Location'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleFindNearbySpots()}
              disabled={isSearchingNearby}
              className="w-full py-2.5 px-4 rounded-lg bg-[#E5A93C] hover:bg-[#EEB955] text-[#0B0B0C] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isSearchingNearby ? 'Searching Nearby…' : 'Find Nearby Scenic Spots'}
              </span>
            </button>
          </div>

          {pinnedLocation?.googleMapsURI && (
            <a
              href={pinnedLocation.googleMapsURI}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5A93C] hover:underline"
            >
              <span>Open pinned place on Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Nearby Scenic Results List */}
        {(nearbyMessage || nearbyPlaces.length > 0) && (
          <div className="rounded-xl border border-white/[0.08] bg-[#121214] p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#F2F1EE]">Nearby Scenic Spots</h3>
              {nearbyPlaces.length > 0 && (
                <span className="font-mono text-[11px] text-[#8E8C87] tabular-nums">
                  {nearbyPlaces.length} results
                </span>
              )}
            </div>
            {nearbyMessage && <p className="text-xs text-[#9B9892]">{nearbyMessage}</p>}

            {nearbyPlaces.length > 0 && (
              <ul className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                {nearbyPlaces.map((place) => (
                  <li key={place.id} className="py-2.5 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNearbyId(place.id);
                        setCameraCenter(place.position);
                        setCameraZoom(14);
                        if (map) {
                          map.panTo(place.position);
                        }
                      }}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <p className="text-xs font-medium text-[#E5E3DD] group-hover:text-[#E5A93C] truncate">
                        {place.name}
                      </p>
                      {place.primaryType && (
                        <p className="text-[11px] text-[#8E8C87] truncate">{place.primaryType}</p>
                      )}
                    </button>
                    {place.googleMapsURI && (
                      <a
                        href={place.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${place.name} on Google Maps`}
                        className="text-[11px] text-[#8E8C87] hover:text-[#F2F1EE] shrink-0 pt-0.5"
                      >
                        Map
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ShootLocationMapSection(props: ShootLocationMapSectionProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  return (
    <section
      id="location"
      aria-labelledby="location-map-heading"
      className="max-w-[1360px] mx-auto px-6 py-20 border-t border-white/[0.08]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-[#E5A93C] mb-2">Location & Scouting</p>
          <h2
            id="location-map-heading"
            className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#F2F1EE]"
          >
            Pin the Shoot Location on Google Maps
          </h2>
        </div>
        <p className="text-sm text-[#9B9892] max-w-md leading-relaxed">
          Search a waterfall or trailhead, drop a pin on terrain or satellite imagery, and discover
          nearby parks and viewpoints. Geotagged JPEGs opened in the studio center automatically.
        </p>
      </div>

      {apiKey ? (
        <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
          <InteractiveMapWorkspace {...props} />
        </APIProvider>
      ) : (
        <div className="rounded-xl border border-white/[0.1] bg-[#121214] p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F2F1EE]">
            Google Maps API key not loaded in this preview session
          </p>
          <p className="text-xs text-[#9B9892]">
            Restart or reload the workspace once <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> is available.
          </p>
        </div>
      )}
    </section>
  );
}
