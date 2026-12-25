import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Globe from 'react-globe.gl';
import type { GlobeMethods } from 'react-globe.gl';
import { AmbientLight, DirectionalLight, MeshLambertMaterial } from 'three';
import { getOrders } from '../../api/orders';
import { ErrorState, Skeleton, formatMoney } from '../ui';
import GlobeErrorBoundary from './GlobeErrorBoundary';
import isWebGLAvailable from './webglSupport';
import useReducedMotion from './useReducedMotion';
import { VANCOUVER, aggregateDestinations, pointRadius, summarize } from './aggregate';
import { isPersonalOrder } from '../orders/isPersonalOrder';
import { groundAt, layerAltitude, layerColors, loadLandLayers } from './landLayers';
import type { GlobeSummary } from './aggregate';

interface PointDatum {
  lat: number;
  lng: number;
  color: string;
  radius: number;
  altitude: number;
  location?: string;
  orders?: number;
  revenue?: number;
}

interface ArcDatum {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  startAltitude: number;
  endAltitude: number;
  /** The moving pulse; otherwise the faint fixed line it travels along. */
  pulse: boolean;
  /** 0–1 offset so the pulses don't all leave at once. */
  phase: number;
}

const OCEAN = '#e6ebf2';
const GREEN = '#15803d';
const TRACK = 'rgba(21, 128, 61, 0.5)';
const PULSE = ['rgba(21, 128, 61, 0)', GREEN];

/** A dot with a white rim, standing just proud of the land around it. */
const dot = (lat: number, lng: number, radius: number, ground: number, extra: Partial<PointDatum> = {}): PointDatum[] => [
  { lat, lng, color: '#ffffff', radius: radius * 1.45, altitude: ground + 0.004, ...extra },
  { lat, lng, color: GREEN, radius, altitude: ground + 0.008, ...extra },
];

const tooltipHtml = (p: object): string => {
  const d = p as PointDatum;
  if (!d.location) {
    return 'Vancouver (origin)';
  }
  const label = d.orders === 1 ? 'order' : 'orders';
  return `<div style="font: 12px Inter, sans-serif; color:#111827; background:#fff; border:1px solid #e5e7eb; border-radius:6px; padding:6px 8px; box-shadow:0 1px 2px rgba(0,0,0,.05)"><strong>${d.location}</strong><br/>${d.orders} ${label} · ${formatMoney(d.revenue ?? 0)}</div>`;
};

export interface ShippingGlobeProps {
  /** Fixed square size; when omitted the globe fills its container width × height. */
  size?: number;
  height?: number;
  onReady?: (summary: GlobeSummary) => void;
}

export default function ShippingGlobe({ size, height = 600, onReady }: ShippingGlobeProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const [containerWidth, setContainerWidth] = useState(0);
  const [globeReady, setGlobeReady] = useState(false);
  const reducedMotion = useReducedMotion();
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const globeMaterial = useMemo(
    () => new MeshLambertMaterial({ color: OCEAN }),
    [],
  );

  const ordersQuery = useQuery({ queryKey: ['orders'], queryFn: () => getOrders(), enabled: webglSupported });
  const landQuery = useQuery({
    enabled: webglSupported,
    queryKey: ['land-layers'],
    queryFn: loadLandLayers,
    staleTime: Infinity,
  });
  const layers = landQuery.data;

  const dests = useMemo(
    () => aggregateDestinations((ordersQuery.data ?? []).filter((o) => !isPersonalOrder(o))),
    [ordersQuery.data],
  );
  /** Destinations with the height of the ground they stand on; Vancouver's is separate. */
  const places = useMemo(
    () => dests.map((d) => ({ ...d, ground: layers ? groundAt(layers, d.lat, d.lng) : 0 })),
    [dests, layers],
  );
  const origin = useMemo(
    () => ({ ...VANCOUVER, ground: layers ? groundAt(layers, VANCOUVER.lat, VANCOUVER.lng) : 0 }),
    [layers],
  );
  const ready = webglSupported && ordersQuery.isSuccess && landQuery.isSuccess;

  const land = useMemo(
    () => (layers ?? []).map((l, i) => ({ ...l, ...layerColors(i), altitude: layerAltitude(l.metres) })),
    [layers],
  );

  const points = useMemo<PointDatum[]>(
    () => [
      ...dot(origin.lat, origin.lng, 0.8, origin.ground),
      ...places.flatMap((d) =>
        dot(d.lat, d.lng, pointRadius(d.orders), d.ground, {
          location: d.location,
          orders: d.orders,
          revenue: d.revenue,
        }),
      ),
    ],
    [origin, places],
  );

  const arcs = useMemo<ArcDatum[]>(
    () =>
      places.flatMap((d, i) => {
        const route = {
          startLat: origin.lat,
          startLng: origin.lng,
          startAltitude: origin.ground,
          endAltitude: d.ground,
          endLat: d.lat,
          endLng: d.lng,
          phase: (i * 0.618) % 1,
        };
        const track = { ...route, pulse: false };
        return reducedMotion ? [track] : [track, { ...route, pulse: true }];
      }),
    [origin, places, reducedMotion],
  );

  useEffect(() => {
    if (!globeReady) return;
    const globe = globeRef.current;
    if (!globe) return;
    // The key light rides on the camera, so the land is lit from the upper
    // left whichever way the globe is turned.
    const camera = globe.camera();
    const key = new DirectionalLight('#ffffff', 1.1);
    key.position.set(-260, 260, 0);
    camera.add(key);
    globe.scene().add(camera);
    globe.lights([new AmbientLight('#ffffff', 2.5)]);
    return () => {
      camera.remove(key);
    };
  }, [globeReady]);

  useEffect(() => {
    if (!globeReady) return;
    const controls = globeRef.current?.controls();
    if (!controls) return;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 0.6;
    if (size != null) {
      controls.enableZoom = false;
    }
    const stopAutoRotate = () => {
      controls.autoRotate = false;
    };
    controls.addEventListener('start', stopAutoRotate);
    globeRef.current?.pointOfView(
      { lat: 38, lng: -95, altitude: size ? 1.9 : 1.6 },
      0,
    );
    return () => controls.removeEventListener('start', stopAutoRotate);
  }, [globeReady, reducedMotion, size]);

  useEffect(() => {
    if (ordersQuery.isSuccess) {
      onReady?.(summarize(dests));
    }
  }, [dests, ordersQuery.isSuccess, onReady]);

  const observerRef = useRef<ResizeObserver | null>(null);
  const containerRef = (node: HTMLDivElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    if (node) {
      const observer = new ResizeObserver(([entry]) => {
        setContainerWidth(entry.contentRect.width);
      });
      observer.observe(node);
      observerRef.current = observer;
    }
  };

  if (!webglSupported) {
    return (
      <div className="flex flex-col items-center justify-center text-center" style={{ height }}>
        <p className="text-gray-700 font-medium">The globe couldn&apos;t be displayed.</p>
        <p className="text-gray-500 text-sm mt-2 max-w-md">
          Your browser has WebGL disabled, which the globe needs to render. Try enabling
          &quot;Use graphics acceleration&quot; in your browser settings and reloading the page.
        </p>
      </div>
    );
  }

  if (ordersQuery.isError || landQuery.isError) {
    const err = (ordersQuery.error ?? landQuery.error) as Error | null;
    return (
      <ErrorState
        message={`Error: ${err?.message ?? 'Failed to load data'}`}
        onRetry={() => {
          void ordersQuery.refetch();
          void landQuery.refetch();
        }}
      />
    );
  }

  if (!ready) {
    return (
      <div role="status" aria-label="Loading globe" style={{ height }}>
        <Skeleton className="w-full h-full" />
      </div>
    );
  }

  const width = size ?? containerWidth;
  const globeHeight = size ?? height;

  return (
    <div
      ref={size == null ? containerRef : undefined}
      style={{ width: '100%', height: globeHeight, display: 'flex', justifyContent: 'center' }}
    >
      {width > 0 && (
        <GlobeErrorBoundary>
          <Globe
            ref={globeRef}
            backgroundColor="#ffffff"
            globeMaterial={globeMaterial}
            showAtmosphere
            atmosphereColor="#cbd5e1"
            atmosphereAltitude={0.1}
            onGlobeReady={() => setGlobeReady(true)}
            polygonsData={land}
            polygonGeoJsonGeometry="geometry"
            polygonAltitude="altitude"
            polygonCapColor="top"
            polygonSideColor="side"
            polygonCapCurvatureResolution={3}
            polygonsTransitionDuration={0}
            pointsData={points}
            pointLat="lat"
            pointLng="lng"
            pointColor="color"
            pointRadius="radius"
            pointAltitude="altitude"
            pointResolution={32}
            pointsTransitionDuration={0}
            pointLabel={tooltipHtml}
            arcsData={arcs}
            arcStartLat="startLat"
            arcStartLng="startLng"
            arcEndLat="endLat"
            arcEndLng="endLng"
            arcStartAltitude="startAltitude"
            arcEndAltitude="endAltitude"
            arcColor={(a: object) => ((a as ArcDatum).pulse ? PULSE : TRACK)}
            arcAltitudeAutoScale={0.35}
            arcStroke={(a: object) => ((a as ArcDatum).pulse ? 0.7 : 0.25)}
            arcDashLength={(a: object) => ((a as ArcDatum).pulse ? 0.35 : 1)}
            arcDashGap={(a: object) => ((a as ArcDatum).pulse ? 1.65 : 0)}
            arcDashInitialGap={(a: object) => ((a as ArcDatum).pulse ? (a as ArcDatum).phase * 2 : 0)}
            arcDashAnimateTime={(a: object) => ((a as ArcDatum).pulse ? 5000 : 0)}
            arcsTransitionDuration={0}
            width={width}
            height={globeHeight}
          />
        </GlobeErrorBoundary>
      )}
    </div>
  );
}
