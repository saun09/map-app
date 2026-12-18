import { geoConicConformal, geoGraticule10, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import type { FeatureCollection, MultiLineString } from 'geojson';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import topoRaw from '../data/india-states.topo.json';
import type { Place, Visit } from '../types';

const topo = topoRaw as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
const statesFC = feature(topo, topo.objects.states) as FeatureCollection<GeoJSON.Geometry, { name: string }>;
const outline = mesh(topo, topo.objects.states, (a, b) => a === b) as MultiLineString;
const inner = mesh(topo, topo.objects.states, (a, b) => a !== b) as MultiLineString;
const graticule = geoGraticule10();

const MAX_ZOOM = 40;
const FIT_MAX_ZOOM = 14;

type Props = {
  places: Place[];
  visits: Record<string, Visit>;
  selectedId: string | null;
  /** Changes whenever the filter changes; triggers auto-fit. */
  fitKey: string;
  onSelect: (id: string | null) => void;
  /** Screen area covered by an overlay (the detail sheet), so a selected pin can be panned into view. */
  insets?: { right: number; bottom: number };
};

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSize((s) => (Math.abs(s.w - width) < 1 && Math.abs(s.h - height) < 1 ? s : { w: width, h: height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Static base map. Memoised so zooming only re-renders the transform, not ~400 KB of path data. */
const BaseMap = memo(function BaseMap({ d, visitedStates }: { d: ReturnType<typeof buildPaths>; visitedStates: Set<string> }) {
  return (
    <>
      <path d={d.graticule} className="fill-none stroke-white/15" strokeWidth={0.6} vectorEffect="non-scaling-stroke" />
      <g>
        {d.states.map((s) => (
          <path
            key={s.name}
            d={s.d}
            className={visitedStates.has(s.name) ? 'fill-map-visited' : 'fill-map-land'}
            style={{ transition: 'fill 400ms' }}
          >
            <title>{s.name}</title>
          </path>
        ))}
      </g>
      <path d={d.inner} className="fill-none stroke-border/70" strokeWidth={0.8} strokeDasharray="3 2" vectorEffect="non-scaling-stroke" />
      <path d={d.outline} className="fill-none stroke-indigo" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
    </>
  );
});

function buildPaths(w: number, h: number) {
  const pad = Math.min(w, h) * 0.04;
  // Lambert conformal conic using the standard parallels of EPSG:7755 (WGS 84 / India NSF LCC).
  const projection = geoConicConformal()
    .parallels([12.472944, 35.172806])
    .rotate([-80, 0])
    .fitExtent([[pad, pad], [w - pad, h - pad]], statesFC);
  const path = geoPath(projection);
  return {
    projection,
    graticule: path(graticule) ?? '',
    states: statesFC.features.map((f) => ({ name: f.properties.name, d: path(f) ?? '' })),
    outline: path(outline) ?? '',
    inner: path(inner) ?? '',
  };
}

type Box = [x0: number, y0: number, x1: number, y1: number];
const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/**
 * Greedy label placement in screen space: selected pin first, then visited, then the rest.
 * Each label tries right, left, above, then below; if all collide it is hidden (the selected one always shows).
 */
type LabelPos = 'right' | 'left' | 'top' | 'bottom';
const LABEL_ATTRS: Record<LabelPos, { x: number; y: number; anchor: 'start' | 'end' | 'middle' }> = {
  right: { x: 11, y: 4, anchor: 'start' },
  left: { x: -11, y: 4, anchor: 'end' },
  top: { x: 0, y: -12, anchor: 'middle' },
  bottom: { x: 0, y: 21, anchor: 'middle' },
};

function placeLabels(
  pins: { p: Place; x: number; y: number; visited: boolean }[],
  t: ZoomTransform,
  w: number,
  h: number,
  show: boolean,
  selectedId: string | null,
) {
  const result = new Map<string, LabelPos>();
  const placed: Box[] = [];
  const order = [...pins].sort(
    (a, b) => Number(b.p.id === selectedId) - Number(a.p.id === selectedId) || Number(b.visited) - Number(a.visited),
  );
  // pins themselves are obstacles too
  const dots: Box[] = pins.map(({ x, y }) => {
    const [sx, sy] = t.apply([x, y]);
    return [sx - 6, sy - 6, sx + 6, sy + 6];
  });
  for (const { p, x, y } of order) {
    if (!show && p.id !== selectedId) continue;
    const [sx, sy] = t.apply([x, y]);
    if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
    const lw = p.name.length * 6.3 + 4;
    const boxes: Record<LabelPos, Box> = {
      right: [sx + 10, sy - 9, sx + 10 + lw, sy + 7],
      left: [sx - 10 - lw, sy - 9, sx - 10, sy + 7],
      top: [sx - lw / 2, sy - 25, sx + lw / 2, sy - 8],
      bottom: [sx - lw / 2, sy + 8, sx + lw / 2, sy + 25],
    };
    const free = (b: Box) =>
      !placed.some((q) => overlaps(b, q)) && !dots.some((d) => overlaps(b, d)) && b[0] >= 0 && b[2] <= w;
    const pos =
      (Object.keys(boxes) as LabelPos[]).find((k) => free(boxes[k])) ?? (p.id === selectedId ? 'right' : undefined);
    if (pos) {
      result.set(p.id, pos);
      placed.push(boxes[pos]);
    }
  }
  return result;
}

export function MapView({ places, visits, selectedId, fitKey, onSelect, insets }: Props) {
  const [wrapRef, { w, h }] = useSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);

  const paths = useMemo(() => (w && h ? buildPaths(w, h) : null), [w, h]);

  const visitedStates = useMemo(() => {
    const s = new Set<string>();
    for (const p of places) if (visits[p.id]) s.add(p.state);
    return s;
  }, [places, visits]);

  const pins = useMemo(() => {
    if (!paths) return [];
    return places
      .map((p) => {
        const xy = paths.projection([p.lng, p.lat]);
        return xy ? { p, x: xy[0], y: xy[1], visited: !!visits[p.id], verified: !!visits[p.id]?.photoId } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      // draw order: unvisited, visited, selected (so the important ones sit on top)
      .sort((a, b) => Number(a.visited) - Number(b.visited) || Number(a.p.id === selectedId) - Number(b.p.id === selectedId));
  }, [paths, places, visits, selectedId]);

  /**
   * Where the map is heading. Programmatic moves record their target here, so a pan that
   * starts while an auto-fit is still animating is computed from the fit's end state.
   */
  const targetRef = useRef<ZoomTransform>(zoomIdentity);

  // zoom behaviour
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !w || !h) return;
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .translateExtent([[-w * 0.6, -h], [w * 1.6, h * 1.6]])
      .extent([[0, 0], [w, h]])
      .on('zoom', (e) => {
        setT(e.transform);
        // a user gesture overrides any programmatic target
        if (e.sourceEvent) targetRef.current = e.transform;
      });
    zoomRef.current = z;
    select(svg).call(z).on('dblclick.zoom', null);
    return () => {
      select(svg).on('.zoom', null);
    };
  }, [w, h]);

  const animateTo = (target: ZoomTransform, ms: number) => {
    const svg = svgRef.current;
    const z = zoomRef.current;
    if (!svg || !z) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    targetRef.current = target;
    select(svg).transition().duration(reduce ? 0 : ms).call(z.transform, target);
  };

  // auto-fit to the visible pins whenever the filter changes
  useEffect(() => {
    if (!paths || !zoomRef.current) return;
    let target = zoomIdentity;
    if (fitKey !== 'all' && pins.length) {
      const xs = pins.map((d) => d.x), ys = pins.map((d) => d.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      // px kept free around the pins in screen space; extra on the right for labels
      const [ml, mr, mv] = [36, Math.min(150, w * 0.3), 48];
      const k = Math.max(1, Math.min(FIT_MAX_ZOOM, (w - ml - mr) / Math.max(x1 - x0, 1), (h - mv * 2) / Math.max(y1 - y0, 1)));
      const cx = ml + (w - ml - mr) / 2;
      target = zoomIdentity.translate(cx - k * (x0 + x1) / 2, h / 2 - k * (y0 + y1) / 2).scale(k);
    }
    animateTo(target, 750);
    // pins is intentionally not a dependency: marking a place visited must not re-zoom the map
  }, [fitKey, paths]);

  // keep the selected pin visible beside/above the detail sheet
  const insetR = insets?.right ?? 0;
  const insetB = insets?.bottom ?? 0;
  useEffect(() => {
    const pin = pins.find((d) => d.p.id === selectedId);
    if (!pin || !zoomRef.current) return;
    const base = targetRef.current;
    const [sx, sy] = base.apply([pin.x, pin.y]);
    const m = 36;
    const [vw, vh] = [w - insetR, h - insetB];
    if (sx >= m && sx <= vw - m && sy >= m && sy <= vh - m) return;
    animateTo(zoomIdentity.translate(vw / 2 - base.k * pin.x, vh / 2 - base.k * pin.y).scale(base.k), 450);
    // only when the selection, the sheet size or the projection changes, not on every visit update
  }, [selectedId, insetR, insetB, paths]);

  const zoomBy = (factor: number) => {
    const base = targetRef.current;
    const k = Math.max(1, Math.min(MAX_ZOOM, base.k * factor));
    const [cx, cy] = [(w - insetR) / 2, (h - insetB) / 2];
    const [px, py] = base.invert([cx, cy]);
    animateTo(zoomIdentity.translate(cx - k * px, cy - k * py).scale(k), 250);
  };
  const reset = () => animateTo(zoomIdentity, 500);

  const k = t.k;
  const showLabels = k >= 3.5 || (fitKey !== 'all' && pins.length <= 20 && k >= 2.5);
  const labels = useMemo(
    () => placeLabels(pins, t, w, h, showLabels, selectedId),
    [pins, t, w, h, showLabels, selectedId],
  );

  return (
    <div ref={wrapRef} className="map-sea relative h-full w-full overflow-hidden">
      {paths && (
        <svg
          ref={svgRef}
          width={w}
          height={h}
          className="block touch-none select-none"
          role="group"
          aria-label="Map of India with place pins"
          onClick={(e) => {
            if (e.target === e.currentTarget || (e.target as Element).tagName === 'path') onSelect(null);
          }}
        >
          <g transform={t.toString()}>
            <BaseMap d={paths} visitedStates={visitedStates} />
            {pins.map(({ p, x, y, visited, verified }) => {
              const selected = p.id === selectedId;
              return (
                <g
                  key={p.id}
                  transform={`translate(${x},${y}) scale(${1 / k})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${p.name}, ${p.state}: ${visited ? (verified ? 'visited, photo verified' : 'visited') : 'not visited'}`}
                  aria-pressed={selected}
                  className="pin cursor-pointer outline-none"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(p.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(p.id);
                    }
                  }}
                >
                  <circle r={15} fill="transparent" />
                  {selected && <circle r={11.5} className="fill-none stroke-indigo" strokeWidth={2.2} />}
                  <circle className="pin-focus fill-none stroke-accent" r={11.5} strokeWidth={2.5} />
                  {visited ? (
                    <>
                      {verified && <circle r={9.5} className="fill-white stroke-marigold" strokeWidth={2.4} />}
                      <circle r={7} className="fill-emerald stroke-white" strokeWidth={1.8} />
                      <path d="M-3 0.2 L-0.9 2.3 L3.1 -2" className="fill-none stroke-white" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
                    </>
                  ) : (
                    <circle r={5} className="fill-unvisited stroke-white" strokeWidth={1.6} />
                  )}
                  {labels.has(p.id) && (() => {
                    const a = LABEL_ATTRS[labels.get(p.id)!];
                    return (
                      <text x={a.x} y={a.y} textAnchor={a.anchor} className="map-label">
                        {p.name}
                      </text>
                    );
                  })()}
                </g>
              );
            })}
          </g>
        </svg>
      )}

      <div className="absolute bottom-3 left-3 flex flex-col overflow-hidden rounded-xl border-2 border-indigo bg-paper shadow-[3px_3px_0_var(--color-indigo)]">
        <button type="button" className="map-ctrl" onClick={() => zoomBy(1.8)} aria-label="Zoom in">+</button>
        <button type="button" className="map-ctrl border-y-2 border-indigo/20" onClick={() => zoomBy(1 / 1.8)} aria-label="Zoom out">−</button>
        <button type="button" className="map-ctrl text-xs" onClick={reset} aria-label="Show all of India">⌂</button>
      </div>
    </div>
  );
}
