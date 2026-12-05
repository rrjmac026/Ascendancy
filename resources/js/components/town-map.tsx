import { router } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { ActiveConflict, DotCounts, FactionKind, MapDistrict, MapLocation } from '@/types/game';
import { formatMoney } from '@/lib/format';
import { propertyIcon } from '@/lib/property';

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

/** The world is a GRID x GRID set of 16:9 tiles. World coordinates run 0..WORLD on both axes. */
export const GRID = 3;
export const WORLD = GRID * 100;

/** world coordinate -> CSS percent of the whole map */
const pct = (v: number) => `${(v / WORLD) * 100}%`;

/** public/images/map/<name>.jpg, laid out row by row */
const TILES: string[][] = [
    ['nw', 'north', 'ne'],
    ['west', 'center', 'east'],
    ['sw', 'south', 'se'],
];

export type Pin = {
    id: string;
    label: string;
    icon: string;
    /** world position (0..300), the center tile is 100..200 */
    x: number;
    y: number;
    href?: string;
    /** roadmap phase it unlocks in; makes the pin a locked "under construction" site */
    locked?: number;
    /** matches locations.slug; when found, the database overrides label, x/y and open state */
    slug?: string;
    /** set at runtime from the database (location is closed) */
    closed?: boolean;
    /** small badge shown on the pin, e.g. "👥 3/3" */
    badge?: string;
};

export const phaseOf = (hour: number): Phase =>
    hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'dusk' : 'night';

const TINT: Record<Phase, string> = {
    dawn: 'bg-orange-300/25',
    day: 'bg-transparent',
    dusk: 'bg-fuchsia-700/30',
    night: 'bg-indigo-950/65',
};

// World positions (0..300). Pins with a `slug` take their position from the database; the rest use these.
export const TOWN_PINS: Pin[] = [
    { id: 'activities', slug: 'community-gym', label: 'Park & Gym', icon: '🏃', x: 125.6, y: 137.1, href: '/activities' },
    { id: 'home', slug: 'riverside-apartments', label: 'My Apartment', icon: '🏠', x: 82.5, y: 111.6 },
    { id: 'law', slug: 'central-police', label: 'Police Precinct', icon: '🚔', x: 279, y: 33.5, href: '/crime' },
    { id: 'prison', slug: 'stonegate-prison', label: 'Stonegate Prison', icon: '⛓️', x: 258.4, y: 121, href: '/crime' },
    { id: 'hall', slug: 'city-hall', label: 'City Hall', icon: '🏛️', x: 285.3, y: 63.8, locked: 7 },
];

/* ---------- walking dots (cosmetic only, animated client-side) ---------- */

const KIND_ORDER: FactionKind[] = ['civilian', 'government', 'police', 'gang', 'business'];

// Color + shape per kind. Shape is a clip-path so the legend stays readable without color.
const KINDS: Record<FactionKind, { label: string; color: string; clip?: string }> = {
    civilian: { label: 'Civilian', color: '#9ca3af' },
    government: { label: 'Government', color: '#3b82f6', clip: 'inset(0)' },
    police: { label: 'Police', color: '#1e3a8a', clip: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)' },
    gang: { label: 'Gang', color: '#ef4444', clip: 'polygon(50% 0, 100% 100%, 0 100%)' },
    business: { label: 'Business', color: '#facc15', clip: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)' },
};

type Point = [number, number];

// Road routes as percent of the CENTER tile, matching center.jpg. Shifted into world coordinates below.
const CENTER_ROADS: Point[][] = [
    [[0, 23], [100, 23]], // main road, top
    [[38, 23], [38, 100]], // left-center vertical road
    [[79, 23], [79, 85]], // right vertical road
    [[11, 27], [11, 68]], // far-left vertical road
    [[38, 56.5], [79, 56.5]], // road below the plaza
    [[49.7, 0], [49.7, 23]], // top vertical road
];

// Road routes in world coordinates (0..300), following the main roads of the world map.
const PATHS: Point[][] = [
    [[12, 94], [300, 94]], // main east-west road
    [[99, 0], [99, 260]], // west vertical road
    [[206, 0], [206, 250]], // central vertical road
    [[271, 0], [271, 170]], // east vertical road
    [[18, 177], [206, 177]], // southern road
];

const PATH_LENGTHS = PATHS.map((path) =>
    path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0),
);

function pointAt(pathIndex: number, distance: number): Point {
    const path = PATHS[pathIndex];
    const total = PATH_LENGTHS[pathIndex];
    const cycle = distance % (total * 2);
    let d = cycle < total ? cycle : total * 2 - cycle; // ping-pong back and forth
    for (let i = 1; i < path.length; i++) {
        const seg = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        if (d <= seg) {
            const f = seg === 0 ? 0 : d / seg;
            return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f];
        }
        d -= seg;
    }
    return path[path.length - 1];
}

const frac = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

type Walker = { kind: FactionKind; path: number; offset: number; speed: number; lane: number };

function WalkingDots({ counts }: { counts: DotCounts }) {
    const refs = useRef<(HTMLSpanElement | null)[]>([]);
    const key = KIND_ORDER.map((k) => counts[k] ?? 0).join('-');

    const walkers = useMemo<Walker[]>(() => {
        const nums = key.split('-').map(Number);
        const list: Walker[] = [];
        KIND_ORDER.forEach((kind, k) => {
            for (let n = 0; n < nums[k]; n++) {
                const i = list.length + 1;
                const path = Math.floor(frac(i) * PATHS.length);
                list.push({
                    kind,
                    path,
                    offset: frac(i + 7) * PATH_LENGTHS[path] * 2,
                    speed: 3 + frac(i + 13) * 3, // world units per second
                    lane: (frac(i + 29) - 0.5) * 1.6,
                });
            }
        });
        return list;
    }, [key]);

    useEffect(() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const start = performance.now();
        let raf = 0;

        const tick = (now: number) => {
            const seconds = (now - start) / 1000;
            walkers.forEach((w, i) => {
                const el = refs.current[i];
                if (!el) return;
                const [x, y] = pointAt(w.path, w.offset + (reduce ? 0 : seconds * w.speed));
                el.style.left = pct(x + w.lane);
                el.style.top = pct(y + w.lane);
            });
            if (!reduce) raf = requestAnimationFrame(tick);
        };

        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [walkers]);

    return (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {walkers.map((w, i) => (
                <span
                    key={i}
                    ref={(el) => {
                        refs.current[i] = el;
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: '-10%', top: '-10%', filter: 'drop-shadow(0 0 1.5px #fff)' }}
                >
                    <span
                        className="block size-3 rounded-full"
                        style={{ backgroundColor: KINDS[w.kind].color, clipPath: KINDS[w.kind].clip, borderRadius: KINDS[w.kind].clip ? 0 : undefined }}
                    />
                </span>
            ))}
        </div>
    );
}

function Legend({ counts }: { counts: DotCounts }) {
    const shown = KIND_ORDER.filter((k) => (counts[k] ?? 0) > 0);
    if (shown.length === 0) return null;

    return (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-slate-950/80 px-3 py-2 text-xs text-white shadow-lg">
            {shown.map((k) => (
                <div key={k} className="flex items-center gap-2 py-0.5">
                    <span
                        className="block size-3 rounded-full"
                        style={{ backgroundColor: KINDS[k].color, clipPath: KINDS[k].clip, borderRadius: KINDS[k].clip ? 0 : undefined }}
                    />
                    {KINDS[k].label}
                </div>
            ))}
        </div>
    );
}

/* ---------- war: troops marching to a district ---------- */

const clamp = (n: number) => Math.min(WORLD - 2, Math.max(2, n));

/**
 * Marching troops walk from the home of whoever sent them to the district.
 * If the sender has no known home, they come in from the edge of the district instead.
 */
function Marches({ conflicts, districts }: { conflicts: ActiveConflict[]; districts: MapDistrict[] }) {
    const base = useRef(Date.now());
    const [, setTick] = useState(0);

    // New numbers from the server: restart the local clock.
    useEffect(() => {
        base.current = Date.now();
    }, [conflicts]);

    useEffect(() => {
        const id = setInterval(() => setTick((t) => t + 1), 1000);
        return () => clearInterval(id);
    }, []);

    const elapsed = (Date.now() - base.current) / 1000;

    const items = conflicts.flatMap((c) => {
        const d = districts.find((x) => x.slug === c.district_slug);
        if (!d || d.map_x == null || d.map_y == null) return [];
        const r = d.map_radius ?? 8;
        const cx = d.map_x;
        const cy = d.map_y;

        return c.marches.flatMap((m, i) => {
            const left = Math.max(0, m.seconds_left - elapsed);
            if (left <= 0) return [];

            const dir = m.side === 'attacker' ? -1 : 1;
            const sx = m.from_x ?? clamp(cx + dir * r * 2.6);
            const sy = m.from_y ?? clamp(cy + dir * r * 1.5 * (16 / 9));
            const p = 1 - left / m.total_seconds;

            return [{ key: `${c.id}-${i}`, side: m.side, troops: m.troops, sx, sy, cx, cy, x: sx + (cx - sx) * p, y: sy + (cy - sy) * p }];
        });
    });

    return (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {/* the route each group is taking */}
            <svg className="absolute inset-0 size-full" viewBox={`0 0 ${WORLD} ${WORLD}`} preserveAspectRatio="none">
                {items.map((m) => (
                    <line
                        key={m.key}
                        x1={m.sx}
                        y1={m.sy}
                        x2={m.cx}
                        y2={m.cy}
                        stroke={m.side === 'attacker' ? '#ef4444' : '#0ea5e9'}
                        strokeWidth={2}
                        strokeDasharray="6 6"
                        strokeOpacity={0.7}
                        vectorEffect="non-scaling-stroke"
                    />
                ))}
            </svg>

            {items.map((m) => (
                <span
                    key={m.key}
                    className={`absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white px-2 py-0.5 text-xs font-bold text-white shadow-lg transition-[left,top] duration-1000 ease-linear ${
                        m.side === 'attacker' ? 'bg-red-600' : 'bg-sky-600'
                    }`}
                    style={{ left: pct(m.x), top: pct(m.y) }}
                >
                    🪖 {m.troops}
                </span>
            ))}
        </div>
    );
}

/* ---------- war: floating fight / casualty popups ---------- */
type Pop = { key: string; x: number; y: number; text: string; cls: string };

/** New events since the last refresh float up over the district. Old ones are not replayed on page load. */
function BattleFx({ conflicts, districts }: { conflicts: ActiveConflict[]; districts: MapDistrict[] }) {
    const seen = useRef<Record<number, number>>({});
    const [pops, setPops] = useState<Pop[]>([]);

    useEffect(() => {
        const fresh: Pop[] = [];

        conflicts.forEach((c) => {
            const events = c.events ?? [];
            const top = events.reduce((m, e) => Math.max(m, e.id), 0);
            const last = seen.current[c.id];
            seen.current[c.id] = Math.max(top, last ?? 0);
            if (last === undefined) return;

            const d = districts.find((x) => x.slug === c.district_slug);
            if (!d || d.map_x == null || d.map_y == null) return;
            const cx = d.map_x;
            const cy = d.map_y;
            const r = d.map_radius ?? 8;

            events
                .filter((e) => e.id > last)
                .forEach((e) => {
                    if (e.attacker_lost > 0) fresh.push({ key: `${e.id}-a`, x: cx - r * 0.45, y: cy, text: `-${e.attacker_lost} 🪖`, cls: 'text-red-300' });
                    if (e.defender_lost > 0) fresh.push({ key: `${e.id}-d`, x: cx + r * 0.45, y: cy, text: `-${e.defender_lost} 🪖`, cls: 'text-sky-300' });
                    if (e.kind === 'fight' && e.character_name) {
                        fresh.push({
                            key: `${e.id}-f`,
                            x: cx,
                            y: cy - r,
                            text: `⚔ ${e.character_name}`,
                            cls: e.side === 'attacker' ? 'text-red-200' : 'text-sky-200',
                        });
                    }
                    if (e.kind === 'down' && e.character_name) {
                        fresh.push({
                            key: `${e.id}-x`,
                            x: cx,
                            y: cy - r,
                            text: `💀 ${e.character_name}`,
                            cls: e.side === 'attacker' ? 'text-red-200' : 'text-sky-200',
                        });
                    }
                });
        });

        if (fresh.length === 0) return;
        setPops((p) => [...p, ...fresh]);
        fresh.forEach((f) => setTimeout(() => setPops((p) => p.filter((x) => x.key !== f.key)), 3500));
    }, [conflicts, districts]);

    return (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <style>{`@keyframes fx-rise{0%{opacity:0;transform:translate(-50%,0)}15%{opacity:1}100%{opacity:0;transform:translate(-50%,-56px)}}`}</style>
            {pops.map((p) => (
                <span
                    key={p.key}
                    className={`absolute whitespace-nowrap rounded-full bg-slate-950/85 px-2 py-0.5 text-sm font-bold shadow-lg ${p.cls}`}
                    style={{ left: pct(p.x), top: pct(p.y), animation: 'fx-rise 3.5s ease-out forwards' }}
                >
                    {p.text}
                </span>
            ))}
        </div>
    );
}

/** Same faction name always gets the same color. */
/** Same faction name always gets the same color. */
const hueOf = (s: string) => {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
};

/** One place that decides a faction's map color. Swap in the customized color later. */
export const factionColor = (name: string, custom?: string | null) => custom ?? `hsl(${hueOf(name)} 80% 58%)`;

// Zoom 1 = one tile fills the screen. 1/GRID shows the whole world at once.
const MIN_ZOOM = 0.34;
const MAX_ZOOM = 2;
const DEFAULT_ZOOM = 1.4;
const ZOOM_STEP = 1.3;

type Props = {
    pins?: Pin[];
    phase: Phase;
    onPin: (pin: Pin) => void;
    /** world position (0..300) to center on at start and on reset; defaults to the middle of the world */
    focus?: { x: number; y: number };
    /** district centers/radii in world coordinates, for control and war rings */
    districts?: MapDistrict[];
    /** cosmetic walkers per faction kind; omit to show none */
    dots?: DotCounts;
    /** buildings that are for sale or owned: shown as clickable markers */
    properties?: MapLocation[];
    onProperty?: (l: MapLocation) => void;
    /** districts currently at war; each gets a pulsing red ring */
    conflicts?: ActiveConflict[];
    onWatch?: (c: ActiveConflict) => void;

    hideLegend?: boolean;
    
};

export default function TownMap({ pins = TOWN_PINS, phase, onPin, focus: focusPoint, districts = [], dots, conflicts = [], properties = [], onProperty, onWatch, hideLegend = false }: Props) {
    const scroller = useRef<HTMLDivElement>(null);
    const [zoom, setZoom] = useState(DEFAULT_ZOOM);
        // Buttons, labels and walkers shrink as you zoom out (and never grow past normal size).
    const uiScale = Math.min(1, Math.max(0.4, Math.sqrt(zoom / DEFAULT_ZOOM)));
    const [resetKey, setResetKey] = useState(0);
    // Where the middle of the screen sits on the map (0..1), so zooming keeps the same spot in view.
    const focus = useRef({ x: (focusPoint?.x ?? WORLD / 2) / WORLD, y: (focusPoint?.y ?? WORLD / 2) / WORLD });

    useLayoutEffect(() => {
        const el = scroller.current;
        if (!el) return;
        el.scrollLeft = focus.current.x * el.scrollWidth - el.clientWidth / 2;
        el.scrollTop = focus.current.y * el.scrollHeight - el.clientHeight / 2;
    }, [zoom, resetKey]);

    function changeZoom(next: number) {
        const el = scroller.current;
        if (el && el.scrollWidth > 0 && el.scrollHeight > 0) {
            focus.current = {
                x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
                y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
            };
        }
        setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100)));
    }

    function resetView() {
        focus.current = { x: (focusPoint?.x ?? WORLD / 2) / WORLD, y: (focusPoint?.y ?? WORLD / 2) / WORLD };
        setZoom(DEFAULT_ZOOM);
        setResetKey((k) => k + 1);
    }

    // Keep the map live: always poll, faster while a war is on, and sleep while the tab is hidden.
    // Polling even with no war is what lets a brand-new declaration appear without a page reload.
    const warOn = conflicts.length > 0;
    useEffect(() => {
        const refresh = () => {
            if (document.visibilityState === 'visible') router.reload({ only: ['active_conflicts'] });
        };
        const id = setInterval(refresh, warOn ? 3_000 : 6_000);
        document.addEventListener('visibilitychange', refresh);

        return () => {
            clearInterval(id);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [warOn]);

    // When a war ends, the district may have a new leader: refresh the control circles once.
    const prevIds = useRef<number[]>([]);
    useEffect(() => {
        const ids = conflicts.map((c) => c.id);
        if (prevIds.current.some((id) => !ids.includes(id))) {
            router.reload({ only: ['districts'] });
        }
        prevIds.current = ids;
    }, [conflicts]);

    return (
        <div className="absolute inset-0">
            <div ref={scroller} className="absolute inset-0 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <style>{`@keyframes float{50%{transform:translateY(-6px)}}@media (prefers-reduced-motion:reduce){.pin-anim{animation:none!important}}`}</style>
                {/* The whole world: GRID x GRID tiles, always 16:9, each tile as big as the old single map. */}
                <div
                    className="relative"
                    style={
                        {
                            width: `calc(max(100vw, 177.78dvh) * ${zoom * GRID})`,
                            height: `calc(max(56.25vw, 100dvh) * ${zoom * GRID})`,
                            '--ui': uiScale,
                        } as CSSProperties
                    }
                >
                    {/* map tiles (the center loads right away, the rest load lazily as you scroll to them) */}
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 bg-slate-900">
                        {TILES.flat().map((name) => (
                            <img
                                key={name}
                                src={`/images/map/${name}.jpg`}
                                alt=""
                                loading={name === 'center' ? 'eager' : 'lazy'}
                                decoding="async"
                                draggable={false}
                                className="size-full select-none object-cover"
                            />
                        ))}
                    </div>

                    {/* time-of-day tint */}
                    <div className={`pointer-events-none absolute inset-0 transition-colors duration-1000 ${TINT[phase]}`} />

                    {/* who controls each district (hidden while it is at war) */}
                    {districts
                        .filter(
                            (d) =>
                                d.map_x != null &&
                                d.map_y != null &&
                                d.map_radius != null &&
                                (d.controller || d.contested) &&
                                !conflicts.some((c) => c.district_slug === d.slug),
                        )
                        .map((d) => {
                            const color = d.controller ? factionColor(d.controller.name) : '#94a3b8';
                            return (
                                <div
                                    key={`ctl-${d.slug}`}
                                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                                    style={{
                                        left: pct(d.map_x!),
                                        top: pct(d.map_y!),
                                        width: pct((d.map_radius ?? 8) * 2),
                                        aspectRatio: '1',
                                        border: `3px ${d.controller ? 'solid' : 'dashed'} ${color}`,
                                        background: `radial-gradient(circle, color-mix(in srgb, ${color} 8%, transparent) 0%, color-mix(in srgb, ${color} 34%, transparent) 100%)`,
                                        boxShadow: `0 0 0 2px rgba(2,6,23,0.6), 0 0 22px 2px color-mix(in srgb, ${color} 70%, transparent), inset 0 0 26px color-mix(in srgb, ${color} 55%, transparent)`,
                                    }}
                                >
                                    <span
                                        className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 bg-slate-950/95 px-2.5 py-0.5 text-xs font-bold shadow-lg"
                                        style={{ color, borderColor: color }}
                                    >
                                        {d.controller ? `🏴 ${d.controller.name}` : '⚔ Contested'}
                                    </span>
                                </div>
                            );
                        })}

                    {/* war rings (the labels are drawn above the pins, further down) */}
                    {conflicts.map((c) => {
                        const d = districts.find((x) => x.slug === c.district_slug);
                        if (!d || d.map_x == null || d.map_y == null || d.map_radius == null) return null;
                        return (
                            <div
                                key={c.id}
                                className="pin-anim pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-4 border-red-500 bg-red-500/15"
                                style={{ left: pct(d.map_x), top: pct(d.map_y), width: pct(d.map_radius * 2), aspectRatio: '1' }}
                                title={`${c.attacker_name} vs ${c.defender_name} in ${d.name}`}
                            />
                        );
                    })}

                    {dots && <WalkingDots counts={dots} />}

                    {pins.map((p) => (
                        <button
                            key={p.id}
                            type="button"
                            onClick={() => onPin(p)}
                            aria-label={p.locked ? `${p.label} (under construction)` : p.closed ? `${p.label} (closed)` : p.label}
                            className={`group absolute -translate-x-1/2 -translate-y-1/2 outline-none ${p.closed ? 'opacity-60' : ''}`}
                            style={{ left: pct(p.x), top: pct(p.y), scale: 'var(--ui)' }}
                        >
                            {p.badge && (
                                <span className="absolute -right-3 top-0 z-10 rounded-full bg-slate-950 px-1.5 py-0.5 text-xs font-bold text-amber-300 ring-1 ring-amber-300/60">
                                    {p.badge}
                                </span>
                            )}
                            {!p.locked && !p.closed && <span className="absolute left-1/2 top-0 -z-10 size-16 -translate-x-1/2 animate-ping rounded-full bg-amber-300/40" />}
                            <span
                                className={`pin-anim mx-auto grid size-16 place-items-center rounded-full border-4 text-3xl shadow-xl transition-[scale] group-hover:scale-125 group-focus-visible:scale-125 ${
                                    p.locked || p.closed ? 'border-slate-400 bg-slate-700 grayscale' : 'animate-[float_2.4s_ease-in-out_infinite] border-amber-300 bg-slate-900'
                                }`}
                            >
                                {p.locked ? '🚧' : p.icon}
                            </span>
                            <span
                                className={`mt-1 block whitespace-nowrap rounded-full bg-slate-950/85 px-3 py-0.5 text-sm font-semibold text-white group-hover:bg-amber-400 group-hover:text-slate-950 group-focus-visible:bg-amber-400 group-focus-visible:text-slate-950 ${
                                    uiScale < 0.6 ? 'hidden' : ''
                                }`}
                            >
                                {p.label}
                                {p.closed && ' (closed)'}
                            </span>
                        </button>
                    ))}

                                        {properties
                        .filter((l) => l.map_x != null && l.map_y != null)
                        .map((l) => {
                            const taken = !!l.owner_name;
                            const color = !taken
                                ? '#34d399'
                                : l.is_mine
                                  ? '#fbbf24'
                                  : l.owner_kind === 'faction'
                                    ? factionColor(l.owner_name!)
                                    : '#94a3b8';
                            const alwaysLabel = taken && l.type !== 'home' && uiScale >= 0.6;
                            return (
                                <button
                                    key={`prop-${l.slug}`}
                                    type="button"
                                    onClick={() => onProperty?.(l)}
                                    aria-label={taken ? `${l.name}, owned by ${l.owner_name}` : `${l.name}, for sale`}
                                    className="group absolute z-[5] -translate-x-1/2 -translate-y-1/2 outline-none"
                                    style={{ left: pct(l.map_x!), top: pct(l.map_y!), scale: 'var(--ui)' }}
                                >
                                    <span
                                        className="grid size-8 place-items-center rounded-full border-[3px] bg-slate-900/90 text-base shadow-lg transition-[scale] group-hover:scale-125 group-focus-visible:scale-125"
                                        style={{ borderColor: color }}
                                    >
                                        {propertyIcon(l)}
                                    </span>
                                    <span
                                        className={`pointer-events-none absolute left-1/2 top-full z-10 mt-0.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/90 px-2 py-0.5 text-xs font-semibold ${
                                            alwaysLabel ? '' : 'hidden group-hover:block group-focus-visible:block'
                                        }`}
                                        style={{ color: taken ? color : '#fff' }}
                                    >
                                        {l.name} · {taken ? l.owner_name : formatMoney(l.price ?? 0)}
                                    </span>
                                </button>
                            );
                        })}

                    {warOn && <Marches conflicts={conflicts} districts={districts} />}
                    {warOn && <BattleFx conflicts={conflicts} districts={districts} />}

                    {/* war labels: drawn last so no pin can hide them, and placed on the top edge of the ring */}
                    {conflicts.map((c) => {
                        const d = districts.find((x) => x.slug === c.district_slug);
                        if (!d || d.map_x == null || d.map_y == null || d.map_radius == null) return null;
                        // The ring is a circle in pixels, so its vertical radius in world units is radius × 16/9.
                        const top = Math.min(WORLD - 6, Math.max(6, d.map_y - d.map_radius * (16 / 9)));
                        return (
                            <div
                                key={`label-${c.id}`}
                                className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                                style={{ left: pct(d.map_x), top: pct(top) }}
                            >
                                <span className="rounded-full bg-red-600 px-3 py-0.5 text-sm font-bold text-white shadow-lg">⚔ {c.label ?? 'War'} · {d.name}</span>
                                <span className="whitespace-nowrap rounded-full bg-slate-950/90 px-2 py-0.5 text-xs font-semibold text-white">
                                    <span className="text-red-300">{c.attacker_name} 🪖{c.attacker_troops}</span>
                                    <span className="mx-1 text-slate-500">vs</span>
                                    {onWatch && (
                                        <button
                                            type="button"
                                            onClick={() => onWatch(c)}
                                            className="pointer-events-auto rounded-full border-2 border-amber-300 bg-amber-400 px-3 py-0.5 text-xs font-bold text-slate-950 shadow-lg hover:brightness-110"
                                        >
                                            🎥 Watch war
                                        </button>
                                    )}
                                    <span className="text-sky-300">🪖{c.defender_troops} {c.defender_name}</span>
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {dots && !hideLegend && <Legend counts={dots} />}

            {/* zoom */}
            <div className="absolute bottom-3 right-3 z-10 flex flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950/85 text-white shadow-lg backdrop-blur">
                <button
                    type="button"
                    onClick={() => changeZoom(zoom * ZOOM_STEP)}
                    disabled={zoom >= MAX_ZOOM}
                    aria-label="Zoom in"
                    className="px-4 py-2 text-xl font-bold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                >
                    +
                </button>
                <button
                    type="button"
                    onClick={() => changeZoom(zoom / ZOOM_STEP)}
                    disabled={zoom <= MIN_ZOOM}
                    aria-label="Zoom out"
                    className="border-t border-white/15 px-4 py-2 text-xl font-bold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                >
                    −
                </button>
                <button
                    type="button"
                    onClick={resetView}
                    aria-label="Back to my home"
                    className="border-t border-white/15 px-4 py-2 text-sm hover:bg-amber-400 hover:text-slate-950"
                >
                    ⟲
                </button>
            </div>
        </div>
    );
}