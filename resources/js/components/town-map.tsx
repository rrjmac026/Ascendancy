import { useEffect, useRef } from 'react';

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
};

export const phaseOf = (hour: number): Phase =>
    hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'dusk' : 'night';

const TINT: Record<Phase, string> = {
    dawn: 'bg-orange-300/25',
    day: 'bg-transparent',
    dusk: 'bg-fuchsia-700/30',
    night: 'bg-indigo-950/65',
};

export const TOWN_PINS: Pin[] = [
    { id: 'activities', label: 'Riverside Park & Gym', icon: '🏃', x: 17.5, y: 21, w: 120, h: 70, color: '#d9d2c0', roof: '#3f8f5a', href: '/activities' },
    { id: 'jobs', label: 'Job Center', icon: '💼', x: 44, y: 22, w: 150, h: 90, color: '#c9d6e8', roof: '#2d5a8a', href: '/jobs' },
    { id: 'bank', label: 'Meridian Bank', icon: '🏦', x: 75, y: 22, w: 140, h: 100, color: '#eadfbe', roof: '#8a6a2d', href: '/wallet' },
    { id: 'home', label: 'My Apartment', icon: '🏠', x: 16, y: 49, w: 130, h: 90, color: '#e0b9a0', roof: '#8a3b2e' },
    { id: 'shops', label: 'Meridian Market', icon: '🛒', x: 68, y: 47, w: 160, h: 70, color: '#f0c6d8', roof: '#b0386b', href: '/shops' },
    { id: 'biz', label: 'Business District', icon: '🏢', x: 26, y: 86, w: 150, h: 70, color: '#9aa6bd', roof: '#4b5670', locked: 3 },
    { id: 'factions', label: 'Faction Row', icon: '🏴', x: 45, y: 88, w: 120, h: 60, color: '#8f8aa3', roof: '#4a4560', locked: 4 },
    { id: 'law', label: 'Police Precinct', icon: '🚔', x: 68, y: 87, w: 130, h: 65, color: '#9db0c4', roof: '#33506e', locked: 5 },
    { id: 'hall', label: 'Town Hall', icon: '🏛️', x: 86, y: 82, w: 140, h: 80, color: '#cfc9b8', roof: '#6b6350', locked: 7 },
];

const TREES: [number, number][] = [
    [60, 120], [110, 300], [420, 90], [560, 330], [950, 120], [1010, 300], [1400, 120],
    [1480, 330], [520, 470], [880, 450], [1330, 470], [180, 780], [1500, 780], [940, 800],
];

type Props = {
    pins?: Pin[];
    phase: Phase;
    onPin: (pin: Pin) => void;
    /** optional painted map (e.g. /images/town-map.jpg, 16:9). Replaces the built-in SVG; pin positions stay the same. */
    art?: string;
};

export default function TownMap({ pins = TOWN_PINS, phase, onPin, art }: Props) {
    const scroller = useRef<HTMLDivElement>(null);
    const lit = phase === 'night' || phase === 'dusk';

    useEffect(() => {
        const el = scroller.current;
        if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    }, []);

    return (
        <div ref={scroller} className="absolute inset-0 overflow-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <style>{`@keyframes float{50%{transform:translateY(-6px)}}@media (prefers-reduced-motion:reduce){.pin-anim{animation:none!important}}`}</style>
            {/* Always 16:9 and always covers the screen, so percent-positioned pins stay glued to the art. */}
            <div className="relative" style={{ width: 'max(100vw, 177.78dvh)', height: 'max(56.25vw, 100dvh)' }}>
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

                {pins.map((p) => (
                    <button
                        key={p.id}
                        type="button"
                        onClick={() => onPin(p)}
                        aria-label={p.locked ? `${p.label} (under construction)` : p.label}
                        className="group absolute -translate-x-1/2 -translate-y-1/2 outline-none"
                        style={{ left: `${p.x}%`, top: `${p.y}%` }}
                    >
                        {!p.locked && <span className="absolute left-1/2 top-0 -z-10 size-16 -translate-x-1/2 animate-ping rounded-full bg-amber-300/40" />}
                        <span
                            className={`pin-anim mx-auto grid size-16 place-items-center rounded-full border-4 text-3xl shadow-xl transition-[scale] group-hover:scale-125 group-focus-visible:scale-125 ${
                                p.locked ? 'border-slate-400 bg-slate-700 grayscale' : 'animate-[float_2.4s_ease-in-out_infinite] border-amber-300 bg-slate-900'
                            }`}
                        >
                            {p.locked ? '🚧' : p.icon}
                        </span>
                        <span className="mt-1 block whitespace-nowrap rounded-full bg-slate-950/85 px-3 py-0.5 text-sm font-semibold text-white group-hover:bg-amber-400 group-hover:text-slate-950 group-focus-visible:bg-amber-400 group-focus-visible:text-slate-950">
                            {p.label}
                        </span>
                    </button>
                ))}
            </div>
        </div>
    );
}