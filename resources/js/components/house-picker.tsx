import { useLayoutEffect, useRef, useState } from 'react';

export type House = {
    slug: string;
    name: string;
    district: string;
    /** world coordinates, 0..WORLD */
    map_x: number | null;
    map_y: number | null;
    capacity?: number;
    residents?: number;
    taken: boolean;
    owner: string | null;
};

type Props = {
    houses: House[];
    value: string;
    onChange: (slug: string) => void;
};

/** Same world as the Town Map: 3x3 tiles, coordinates 0..300 on both axes. The whole world is 16:9. */
const WORLD = 300;
const TILES = ['nw', 'north', 'ne', 'west', 'center', 'east', 'sw', 'south', 'se'];
const pct = (v: number) => `${(v / WORLD) * 100}%`;

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const START_ZOOM = 2.5;

const shared = (h: House) => (h.capacity ?? 1) > 1;
const people = (h: House) => `${h.residents ?? 0}/${h.capacity ?? 1}`;
const takenText = (h: House) =>
    (h.residents ?? 0) > 0 && (h.residents ?? 0) >= (h.capacity ?? 1)
        ? `full, ${h.owner} live${(h.residents ?? 0) > 1 ? '' : 's'} here`
        : `owned by ${h.owner}`;

/** The world map with every house as a button. Free houses can be picked, full ones are locked. */
export default function HousePicker({ houses, value, onChange }: Props) {
    const scroller = useRef<HTMLDivElement>(null);
    const [zoom, setZoom] = useState(START_ZOOM);

    // Start on the first free house; later zoom changes keep whatever is in the middle of the view.
    const first = houses.find((h) => !h.taken && h.map_x != null && h.map_y != null);
    const focus = useRef({ x: (first?.map_x ?? 60) / WORLD, y: (first?.map_y ?? 130) / WORLD });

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

    return (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
            <div ref={scroller} className="absolute inset-0 overflow-auto">
                <div
                    className="relative aspect-video"
                    style={{ width: `${zoom * 100}%` }}
                    onClick={(e) => {
                        if (!e.altKey) return;
                        const r = e.currentTarget.getBoundingClientRect();
                        console.log(
                            (((e.clientX - r.left) / r.width) * 300).toFixed(1),
                            (((e.clientY - r.top) / r.height) * 300).toFixed(1),
                        );
                    }}
                >
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 bg-slate-900">
                        {TILES.map((name) => (
                            <img
                                key={name}
                                src={`/images/map/${name}.jpg`}
                                alt=""
                                decoding="async"
                                draggable={false}
                                className="size-full select-none object-cover"
                            />
                        ))}
                    </div>

                    {houses.map((h) => {
                        if (h.map_x == null || h.map_y == null) return null;
                        const selected = h.slug === value;

                        return (
                            <button
                                key={h.slug}
                                type="button"
                                disabled={h.taken}
                                onClick={() => onChange(h.slug)}
                                aria-label={h.taken ? `${h.name}, ${takenText(h)}` : `Live in ${h.name}${shared(h) ? `, ${people(h)} living here` : ''}`}
                                aria-pressed={selected}
                                title={h.taken ? `${h.name} (${takenText(h)})` : `${h.name}${shared(h) ? ` (${people(h)} living here)` : ''}`}
                                className="group absolute -translate-x-1/2 -translate-y-1/2 outline-none"
                                style={{ left: pct(h.map_x), top: pct(h.map_y), zIndex: selected ? 20 : 10 }}
                            >
                                <span
                                    className={`grid size-6 place-items-center rounded-full border-2 text-xs shadow-lg transition-transform sm:size-7 sm:text-sm ${
                                        h.taken
                                            ? 'cursor-not-allowed border-slate-400 bg-slate-700 opacity-70'
                                            : selected
                                              ? 'scale-125 border-amber-300 bg-amber-500 ring-4 ring-amber-300/50'
                                              : 'border-emerald-300 bg-emerald-600/90 group-hover:scale-125 group-focus-visible:scale-125'
                                    }`}
                                >
                                    {h.taken ? '🔒' : selected ? '✅' : '🏠'}
                                </span>
                                {shared(h) && (
                                    <span className="pointer-events-none absolute -right-3 -top-2 rounded-full bg-slate-950 px-1.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-300/60">
                                        👥 {people(h)}
                                    </span>
                                )}
                                {(selected || !h.taken) && (
                                    <span
                                        className={`pointer-events-none absolute left-1/2 top-full mt-0.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/90 px-2 py-0.5 text-[10px] font-semibold text-white sm:text-xs ${
                                            selected ? 'block' : 'hidden group-hover:block group-focus-visible:block'
                                        }`}
                                    >
                                        {h.name}
                                        {shared(h) ? ` · 👥 ${people(h)}` : ''}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="pointer-events-none absolute bottom-2 left-2 flex gap-3 rounded-lg bg-slate-950/85 px-3 py-1.5 text-xs text-white">
                <span>🏠 Free</span>
                <span>🔒 Full / owned</span>
                <span>👥 residents / capacity</span>
            </div>

            <div className="absolute bottom-2 right-2 z-30 flex overflow-hidden rounded-lg border border-white/15 bg-slate-950/85 text-white shadow-lg">
                <button
                    type="button"
                    onClick={() => changeZoom(zoom / 1.4)}
                    disabled={zoom <= MIN_ZOOM}
                    aria-label="Zoom out"
                    className="px-3 py-1 text-lg font-bold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                >
                    −
                </button>
                <button
                    type="button"
                    onClick={() => changeZoom(zoom * 1.4)}
                    disabled={zoom >= MAX_ZOOM}
                    aria-label="Zoom in"
                    className="border-l border-white/15 px-3 py-1 text-lg font-bold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                >
                    +
                </button>
            </div>
        </div>
    );
}