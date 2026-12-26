import 'maplibre-gl/dist/maplibre-gl.css';
import { categoryColor, type PlaceSummary } from '@atlas/shared';
import { AttributionControl, LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource, type MapGeoJSONFeature } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useRef, useState } from 'react';
import { coordinatesOf, useItineraries } from '../itineraries/store.ts';
import { useIsOnline } from '../lib/offline.ts';
import { useIsDesktop } from '../lib/useMediaQuery.ts';
import { useSettings } from '../settings/store.ts';
import { useIsDark } from '../settings/theme.ts';
import { useAtlas } from '../store/atlas.ts';
import { useFilters, useKeptPlaces } from '../store/filters.ts';
import { useUi } from '../store/ui.ts';
import { departmentBubbles, regionBubbles, type Bubble } from './groups.ts';
import { circle } from '../nearby/circle.ts';
import { isReliefMissing, showRelief, useMissingRelief } from './relief.ts';
import { AROUND_SOURCE, DEPARTMENT_MAX_ZOOM, mapStyle, PLACES_SOURCE, recolor, REGION_MAX_ZOOM, ROUTE_SOURCE } from './style.ts';

setWorkerUrl(workerUrl);

const FRANCE: [number, number, number, number] = [-5.1, 41.35, 9.55, 51.1];
/** Largeur de la fiche sur ordinateur : le lieu choisi est recentré dans la partie visible. */
export const PANEL_WIDTH = 400;

type Level = 'region' | 'department' | 'place';
const levelAt = (zoom: number): Level =>
  zoom < REGION_MAX_ZOOM ? 'region' : zoom < DEPARTMENT_MAX_ZOOM ? 'department' : 'place';

const viewOf = (map: MapLibreMap) => {
  const bounds = map.getBounds();
  return { zoom: map.getZoom(), bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()] as const };
};

const toFeatures = (places: readonly PlaceSummary[]) => ({
  type: 'FeatureCollection' as const,
  features: places.map(({ id, name, category, lat, lng }) => ({
    type: 'Feature' as const,
    geometry: { type: 'Point' as const, coordinates: [lng, lat] },
    properties: { id, name, category },
  })),
});

function bubbleElement({ name, count }: Bubble, onClick: () => void): HTMLElement {
  const button = document.createElement('button');
  const size = Math.round(26 + Math.min(Math.sqrt(count), 32) * 0.42);
  button.className = 'atlas-bubble';
  button.style.width = button.style.height = `${size}px`;
  button.textContent = count.toLocaleString('fr');
  button.setAttribute('aria-label', `${name} : ${count} lieux`);
  const label = document.createElement('span');
  label.className = 'atlas-bubble-label';
  label.textContent = name;
  button.append(label);
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

export function AtlasMap() {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [level, setLevel] = useState<Level>('region');
  const isDesktop = useIsDesktop();
  const isDark = useIsDark();
  const startsDark = useRef(isDark);
  const hasRelief = useSettings((state) => state.settings.relief);
  const isOnline = useIsOnline();

  const { places, regions, departments } = useAtlas();
  const { scheme, around } = useFilters();
  const visible = useKeptPlaces();
  const { selectedId, select, target, frame, flyTo, setCenter } = useUi();
  const itinerary = useItineraries(({ itineraries, currentId }) => (currentId ? itineraries[currentId] : undefined));

  useEffect(() => {
    if (!container.current) return;
    const instance = new MapLibreMap({
      container: container.current,
      style: mapStyle(startsDark.current),
      bounds: FRANCE,
      // En bas, la place des boutons.
      fitBoundsOptions: { padding: { top: 8, right: 18, bottom: 104, left: 4 } },
      minZoom: 1.5,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    instance.touchZoomRotate.disableRotation();
    instance.addControl(new AttributionControl({ compact: true }), 'top-left');
    const updateLevel = () => setLevel(levelAt(instance.getZoom()));
    instance.on('zoom', updateLevel);
    instance.on('moveend', () => setCenter(instance.getCenter()));
    instance.once('style.load', () => {
      updateLevel();
      setMap(instance);
    });
    return () => {
      setMap(null);
      instance.remove();
    };
  }, [setCenter]);

  useEffect(() => {
    if (map) recolor(map, isDark, hasRelief);
  }, [map, isDark, hasRelief]);

  useEffect(() => {
    if (map) showRelief(map, hasRelief, isDark);
  }, [map, hasRelief, isDark]);

  // Une tuile manquée n'est pas redemandée par la carte : au retour du réseau, on la recharge.
  useEffect(() => {
    if (map && isOnline && hasRelief && useMissingRelief.getState().missing.size > 0) showRelief(map, hasRelief, isDark);
  }, [isOnline]);

  // Clics sur les pins et les amas.
  useEffect(() => {
    if (!map) return;
    const onPin = ({ features }: { features?: MapGeoJSONFeature[] }) => {
      const id: unknown = features?.[0]?.properties.id;
      if (typeof id === 'string') select(id);
    };
    const onCluster = async ({ features }: { features?: MapGeoJSONFeature[] }) => {
      const feature = features?.[0];
      if (feature?.geometry.type !== 'Point') return;
      const [lng = 0, lat = 0] = feature.geometry.coordinates;
      const source = map.getSource<GeoJSONSource>(PLACES_SOURCE);
      const zoom = await source?.getClusterExpansionZoom(Number(feature.properties.cluster_id));
      map.easeTo({ center: [lng, lat], zoom: (zoom ?? map.getZoom()) + 0.3 });
    };
    const pointer = () => void (map.getCanvas().style.cursor = 'pointer');
    const arrow = () => void (map.getCanvas().style.cursor = '');
    const subscriptions = [
      map.on('click', 'pins', onPin),
      map.on('click', 'clusters', (event) => void onCluster(event)),
      ...['pins', 'clusters'].flatMap((layer) => [map.on('mouseenter', layer, pointer), map.on('mouseleave', layer, arrow)]),
    ];
    return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
  }, [map, select]);

  useEffect(() => {
    void map?.getSource<GeoJSONSource>(PLACES_SOURCE)?.setData(toFeatures(visible));
  }, [map, visible]);

  useEffect(() => {
    if (!map) return;
    map.setLayoutProperty('regions-current', 'visibility', scheme === 'current' ? 'visible' : 'none');
    map.setLayoutProperty('regions-legacy', 'visibility', scheme === 'legacy' ? 'visible' : 'none');
  }, [map, scheme]);

  // Bulles par région ou par département, selon le zoom.
  useEffect(() => {
    if (!map || level === 'place') return;
    const bubbles = level === 'region' ? regionBubbles(visible, regions, scheme) : departmentBubbles(visible, departments);
    const markers = bubbles.map((bubble) => {
      const overseas = /^(C-|[RL]-0|97|98)/.test(bubble.code) || bubble.code.length === 3;
      const zoom = level === 'region' && !overseas ? REGION_MAX_ZOOM + 0.7 : DEPARTMENT_MAX_ZOOM + 0.4;
      const element = bubbleElement(bubble, () => flyTo({ lat: bubble.lat, lng: bubble.lng, zoom }));
      return new Marker({ element }).setLngLat([bubble.lng, bubble.lat]).addTo(map);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [map, level, visible, regions, departments, scheme, flyTo]);

  useEffect(() => {
    if (map && target) map.flyTo({ center: [target.lng, target.lat], zoom: target.zoom, speed: 1.6 });
  }, [map, target]);

  useEffect(() => {
    const [first, ...rest] = frame?.points ?? [];
    if (!map || !first) return;
    const bounds = rest.reduce((box, point) => box.extend(point), new LngLatBounds(first, first));
    map.fitBounds(bounds, { padding: { top: 60, right: 50, bottom: 200, left: 50 }, maxZoom: 13, duration: 900 });
  }, [map, frame]);

  // « Autour de moi » : position et cercle du rayon, tenus en entier à l'écran.
  useEffect(() => {
    if (!map) return;
    const ring = around ? circle(around.center, around.km) : [];
    void map.getSource<GeoJSONSource>(AROUND_SOURCE)?.setData({
      type: 'FeatureCollection',
      features: around ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} }] : [],
    });
    for (const layer of [AROUND_SOURCE, 'around-edge']) map.setLayoutProperty(layer, 'visibility', around ? 'visible' : 'none');
    if (!around) return;
    const bounds = ring.reduce((box, point) => box.extend(point), new LngLatBounds(around.center, around.center));
    map.fitBounds(bounds, { padding: { top: 24, right: 24, bottom: 190, left: 24 }, duration: 900 });
    const element = document.createElement('div');
    element.className = 'atlas-me';
    const marker = new Marker({ element }).setLngLat(around.center).addTo(map);
    return () => void marker.remove();
  }, [map, around]);

  // Itinéraire ouvert : tracé et étapes numérotées.
  useEffect(() => {
    if (!map) return;
    const stops = coordinatesOf(itinerary?.stops ?? []);
    const line = itinerary?.geometry ?? stops;
    void map.getSource<GeoJSONSource>(ROUTE_SOURCE)?.setData({
      type: 'FeatureCollection',
      features: line.length < 2 ? [] : [{ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: {} }],
    });
    const markers = stops.map((point, index) => {
      const element = document.createElement('div');
      element.className = 'atlas-stop';
      element.textContent = String(index + 1);
      return new Marker({ element }).setLngLat(point).addTo(map);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [map, itinerary, places]);

  // Lieu choisi : pin agrandi, recentré dans la partie que la fiche ne cache pas.
  useEffect(() => {
    const place = places.find(({ id }) => id === selectedId);
    if (!map || !place) return;
    const element = document.createElement('div');
    element.className = 'atlas-selected';
    element.style.background = categoryColor(place.category, isDark);
    const marker = new Marker({ element }).setLngLat([place.lng, place.lat]).addTo(map);
    const height = map.getContainer().clientHeight;
    map.easeTo({
      center: [place.lng, place.lat],
      zoom: Math.max(map.getZoom(), DEPARTMENT_MAX_ZOOM + 1),
      offset: isDesktop ? [-PANEL_WIDTH / 2, 0] : [0, -height * 0.28],
      duration: 700,
    });
    return () => void marker.remove();
  }, [map, places, selectedId, isDesktop, isDark]);

  return (
    <>
      <div ref={container} className="size-full" role="region" aria-label="Carte des lieux" />
      {map && hasRelief && !isOnline && <ReliefNotice map={map} />}
    </>
  );
}

function ReliefNotice({ map }: { map: MapLibreMap }) {
  const missing = useMissingRelief((state) => state.missing);
  const [view, setView] = useState(() => viewOf(map));
  useEffect(() => {
    const subscription = map.on('moveend', () => setView(viewOf(map)));
    return () => subscription.unsubscribe();
  }, [map]);
  if (!isReliefMissing(missing, view)) return null;
  return <p role="status" className="pointer-events-none absolute top-16 left-1/2 z-10 -translate-x-1/2 rounded-full border border-ink/20 bg-paper px-3.5 py-1.5 text-sm whitespace-nowrap shadow-md">Relief indisponible hors ligne</p>;
}
