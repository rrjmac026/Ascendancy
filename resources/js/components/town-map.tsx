import { router } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ActiveConflict, DotCounts, FactionKind, MapDistrict } from '@/types/game';

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

export type Pin = {
    id: string;
    label: string;
    icon: string;
    /** position on the 1600x900 map, in percent */
    x: number;
    y: number;
    /** building look (only used by the built-in SVG art) */
    w: number;
    h: number;
    color: string;
    roof: string;
    href?: string;
    /** roadmap phase it unlocks in; makes the pin a locked "under construction" site */
    locked?: number;
    /** matches locations.slug; when found, the database overrides label, x/y and open state */
    slug?: string;
    /** set at runtime from the database (location is closed) */
    closed?: boolean;
};

export const phaseOf = (hour: number): Phase =>
    hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'dusk' : 'night';

const TINT: Record<Phase, string> = {
    dawn: 'bg-orange-300/25',
    day: 'bg-transparent',
    dusk: 'bg-fuchsia-700/30',
    night: 'bg-indigo-950/65',
};

// Positions match /images/town-map.jpg (percent of the image).
// Add `slug: '<location slug>'` to a pin to let the database control it (check WorldSeeder for real slugs).
export const TOWN_PINS: Pin[] = [
    { id: 'activities', slug: 'community-gym', label: 'Park & Gym', icon: '🏃', x: 71, y: 44, w: 120, h: 70, color: '#d9d2c0', roof: '#3f8f5a', href: '/activities' },
    { id: 'jobs', slug: 'employment-office', label: 'Job Center', icon: '💼', x: 57.8, y: 12, w: 150, h: 90, color: '#c9d6e8', roof: '#2d5a8a', href: '/jobs' },
    { id: 'bank', slug: 'central-bank', label: 'Meridian Bank', icon: '🏦', x: 21, y: 13, w: 140, h: 100, color: '#eadfbe', roof: '#8a6a2d', href: '/wallet' },
    { id: 'home', slug: 'riverside-apartments', label: 'My Apartment', icon: '🏠', x: 17.5, y: 33, w: 130, h: 90, color: '#e0b9a0', roof: '#8a3b2e' },
    { id: 'shops', slug: 'riverside-market', label: 'Riverside Market', icon: '🛒', x: 31, y: 13, w: 160, h: 70, color: '#f0c6d8', roof: '#b0386b', href: '/shops' },
    { id: 'biz', label: 'Business District', icon: '🏢', x: 69.4, y: 12, w: 150, h: 70, color: '#9aa6bd', roof: '#4b5670', href: '/businesses' },
    { id: 'factions', label: 'Faction Row', icon: '🏴', x: 76, y: 84, w: 120, h: 60, color: '#8f8aa3', roof: '#4a4560', href: '/factions' },
    { id: 'law', slug: 'central-police', label: 'Police Precinct', icon: '🚔', x: 71, y: 66, w: 130, h: 65, color: '#9db0c4', roof: '#33506e', locked: 5 },
    { id: 'hall', slug: 'city-hall', label: 'City Hall', icon: '🏛️', x: 50, y: 36, w: 140, h: 80, color: '#cfc9b8', roof: '#6b6350', locked: 7 },
];

const TREES: [number, number][] = [
    [60, 120], [110, 300], [420, 90], [560, 330], [950, 120], [1010, 300], [1400, 120],
    [1480, 330], [520, 470], [880, 450], [1330, 470], [180, 780], [1500, 780], [940, 800],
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

// Road routes in map percent, matching /images/town-map.jpg. Redo if the image changes.
const PATHS: Point[][] = [
    [[0, 23], [100, 23]], // main road, top
    [[38, 23], [38, 100]], // left-center vertical road
    [[79, 23], [79, 85]], // right vertical road
    [[11, 27], [11, 68]], // far-left vertical road
    [[38, 56.5], [79, 56.5]], // road below the plaza
    [[49.7, 0], [49.7, 23]], // top vertical road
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
                    speed: 3 + frac(i + 13) * 3, // map-percent per second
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
                el.style.left = `${x + w.lane}%`;
                el.style.top = `${y + w.lane}%`;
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

const clamp = (n: number) => Math.min(98, Math.max(2, n));

/**
 * Marching troops walk from the home of whoever sent them to the district.
 * If the sender has no known home, they come in from the screen edge instead.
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
            <svg className="absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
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
                    style={{ left: `${m.x}%`, top: `${m.y}%` }}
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
                    style={{ left: `${p.x}%`, top: `${p.y}%`, animation: 'fx-rise 3.5s ease-out forwards' }}
                >
                    {p.text}
                </span>
            ))}
        </div>
    );
}

/** Same faction name always gets the same color. */
const hueOf = (s: string) => {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

type Props = {
    pins?: Pin[];
    phase: Phase;
    onPin: (pin: Pin) => void;
    /** optional painted map (e.g. /images/town-map.jpg, 16:9). Replaces the built-in SVG; pin positions stay the same. */
    art?: string;
    /** district centers/radii for war rings */
    districts?: MapDistrict[];
    /** cosmetic walkers per faction kind; omit to show none */
    dots?: DotCounts;
    /** districts currently at war; each gets a pulsing red ring */
    conflicts?: ActiveConflict[];
};

export default function TownMap({ pins = TOWN_PINS, phase, onPin, art, districts = [], dots, conflicts = [] }: Props) {
    const scroller = useRef<HTMLDivElement>(null);
    const lit = phase === 'night' || phase === 'dusk';
    const [zoom, setZoom] = useState(1.4);
    // Where the middle of the screen sits on the map, so zooming keeps the same spot in view.
    const focus = useRef({ x: 0.5, y: 0.5 });

    useLayoutEffect(() => {
        const el = scroller.current;
        if (!el) return;
        el.scrollLeft = focus.current.x * el.scrollWidth - el.clientWidth / 2;
        el.scrollTop = focus.current.y * el.scrollHeight - el.clientHeight / 2;
    }, [zoom]);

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
                {/* Always 16:9 and always covers the screen, so percent-positioned pins stay glued to the art. */}
                <div
                    className="relative"
                    style={{
                        width: `calc(max(100vw, 177.78dvh) * ${zoom})`,
                        height: `calc(max(56.25vw, 100dvh) * ${zoom})`,
                    }}
                >
                    {art ? (
                        <img src={art} alt="" className="absolute inset-0 size-full select-none object-cover" draggable={false} />
                    ) : (
                        <svg viewBox="0 0 1600 900" className="absolute inset-0 size-full" aria-hidden="true">
                            <defs>
                                <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0" stopColor="#68b862" />
                                    <stop offset="1" stopColor="#4a9a52" />
                                </linearGradient>
                            </defs>
                            <rect width="1600" height="900" fill="url(#grass)" />
                            <ellipse cx="280" cy="250" rx="220" ry="120" fill="#7ccb72" />
                            {/* river + bridge */}
                            <path d="M-20 640 C 300 560, 520 720, 860 650 S 1380 520, 1640 600" stroke="#3f95cc" strokeWidth="130" fill="none" />
                            <path d="M-20 640 C 300 560, 520 720, 860 650 S 1380 520, 1640 600" stroke="#67bde8" strokeWidth="104" fill="none" />
                            {/* roads */}
                            <path d="M-20 340 H1640" stroke="#6b7080" strokeWidth="58" />
                            <path d="M-20 340 H1640" stroke="#e8d98a" strokeWidth="3" strokeDasharray="22 18" />
                            <path d="M860 -20 V920" stroke="#6b7080" strokeWidth="50" />
                            <path d="M-20 835 H1640" stroke="#6b7080" strokeWidth="44" />
                            <rect x="815" y="585" width="90" height="130" rx="6" fill="#a9835a" stroke="#7d5d3a" strokeWidth="4" />
                            {TREES.map(([x, y]) => (
                                <g key={`${x}-${y}`}>
                                    <rect x={x - 5} y={y} width="10" height="24" fill="#6b4a2f" />
                                    <circle cx={x} cy={y - 6} r="28" fill="#2f7d46" />
                                    <circle cx={x - 10} cy={y - 14} r="14" fill="#3f9658" />
                                </g>
                            ))}
                            {pins.map((p) => {
                                const cx = p.x * 16;
                                const top = p.y * 9 + 60;
                                return (
                                    <g key={p.id} opacity={p.locked ? 0.65 : 1}>
                                        <ellipse cx={cx} cy={top + p.h} rx={p.w * 0.62} ry="10" fill="rgba(0,0,0,.25)" />
                                        <rect x={cx - p.w / 2} y={top} width={p.w} height={p.h} rx="4" fill={p.color} />
                                        <polygon points={`${cx - p.w / 2 - 8},${top} ${cx},${top - p.h * 0.32} ${cx + p.w / 2 + 8},${top}`} fill={p.roof} />
                                        {[0.16, 0.6].map((f) => (
                                            <rect key={f} x={cx - p.w / 2 + p.w * f} y={top + p.h * 0.2} width={p.w * 0.24} height={p.h * 0.3} rx="2" fill={lit ? '#ffd36e' : '#a9cbe6'} />
                                        ))}
                                        <rect x={cx - 9} y={top + p.h - 30} width="18" height="30" fill="#4a2f22" />
                                    </g>
                                );
                            })}
                        </svg>
                    )}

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
                            const color = d.controller ? `hsl(${hueOf(d.controller.name)} 70% 55%)` : '#94a3b8';
                            return (
                                <div
                                    key={`ctl-${d.slug}`}
                                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed"
                                    style={{
                                        left: `${d.map_x}%`,
                                        top: `${d.map_y}%`,
                                        width: `${(d.map_radius ?? 8) * 2}%`,
                                        aspectRatio: '1',
                                        borderColor: color,
                                        backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
                                    }}
                                >
                                    <span
                                        className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/85 px-2 py-0.5 text-xs font-semibold"
                                        style={{ color }}
                                    >
                                        {d.controller ? `🏴 ${d.controller.name}` : '⚔ Contested'}
                                    </span>
                                </div>
                            );
                        })}
                    {/* war rings */}
                    {/* war rings (the labels are drawn above the pins, further down) */}
                    {conflicts.map((c) => {
                        const d = districts.find((x) => x.slug === c.district_slug);
                        if (!d || d.map_x == null || d.map_y == null || d.map_radius == null) return null;
                        return (
                            <div
                                key={c.id}
                                className="pin-anim pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-4 border-red-500 bg-red-500/15"
                                style={{ left: `${d.map_x}%`, top: `${d.map_y}%`, width: `${d.map_radius * 2}%`, aspectRatio: '1' }}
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
                            style={{ left: `${p.x}%`, top: `${p.y}%` }}
                        >
                            {!p.locked && !p.closed && <span className="absolute left-1/2 top-0 -z-10 size-16 -translate-x-1/2 animate-ping rounded-full bg-amber-300/40" />}
                            <span
                                className={`pin-anim mx-auto grid size-16 place-items-center rounded-full border-4 text-3xl shadow-xl transition-[scale] group-hover:scale-125 group-focus-visible:scale-125 ${
                                    p.locked || p.closed ? 'border-slate-400 bg-slate-700 grayscale' : 'animate-[float_2.4s_ease-in-out_infinite] border-amber-300 bg-slate-900'
                                }`}
                            >
                                {p.locked ? '🚧' : p.icon}
                            </span>
                            <span className="mt-1 block whitespace-nowrap rounded-full bg-slate-950/85 px-3 py-0.5 text-sm font-semibold text-white group-hover:bg-amber-400 group-hover:text-slate-950 group-focus-visible:bg-amber-400 group-focus-visible:text-slate-950">
                                {p.label}
                                {p.closed && ' (closed)'}
                            </span>
                        </button>
                    ))}
                                        {warOn && <Marches conflicts={conflicts} districts={districts} />}
                    {warOn && <BattleFx conflicts={conflicts} districts={districts} />}

                    {/* war labels: drawn last so no pin can hide them, and placed on the top edge of the ring */}
                    {conflicts.map((c) => {
                        const d = districts.find((x) => x.slug === c.district_slug);
                        if (!d || d.map_x == null || d.map_y == null || d.map_radius == null) return null;
                        // The ring is a circle in pixels, so its vertical radius in map percent is radius × 16/9.
                        const top = Math.min(94, Math.max(6, d.map_y - d.map_radius * (16 / 9)));
                        return (
                            <div
                                key={`label-${c.id}`}
                                className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                                style={{ left: `${d.map_x}%`, top: `${top}%` }}
                            >
                                <span className="rounded-full bg-red-600 px-3 py-0.5 text-sm font-bold text-white shadow-lg">⚔ {c.label ?? 'War'} · {d.name}</span>
                                <span className="whitespace-nowrap rounded-full bg-slate-950/90 px-2 py-0.5 text-xs font-semibold text-white">
                                    <span className="text-red-300">{c.attacker_name} 🪖{c.attacker_troops}</span>
                                    <span className="mx-1 text-slate-500">vs</span>
                                    <span className="text-sky-300">🪖{c.defender_troops} {c.defender_name}</span>
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {dots && <Legend counts={dots} />}

            {/* zoom */}
            <div className="absolute bottom-3 right-3 z-10 flex flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-950/85 text-white shadow-lg backdrop-blur">
                <button
                    type="button"
                    onClick={() => changeZoom(zoom + 0.25)}
                    disabled={zoom >= MAX_ZOOM}
                    aria-label="Zoom in"
                    className="px-4 py-2 text-xl font-bold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                >
                    +
                </button>
                <button
                    type="button"
                    onClick={() => changeZoom(zoom - 0.25)}
                    disabled={zoom <= MIN_ZOOM}
                    aria-label="Zoom out"
                    className="border-t border-white/15 px-4 py-2 text-xl font-bold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                >
                    −
                </button>
                <button
                    type="button"
                    onClick={() => changeZoom(1.4)}
                    aria-label="Reset zoom"
                    className="border-t border-white/15 px-4 py-2 text-sm hover:bg-amber-400 hover:text-slate-950"
                >
                    ⟲
                </button>
            </div>
        </div>
    );
}