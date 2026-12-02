export type House = {
    slug: string;
    name: string;
    district: string;
    map_x: number | null;
    map_y: number | null;
    taken: boolean;
    owner: string | null;
};

type Props = {
    houses: House[];
    value: string;
    onChange: (slug: string) => void;
};

/** The town map with every house as a button. Free houses can be picked, taken ones are locked. */
export default function HousePicker({ houses, value, onChange }: Props) {
    return (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
            <img src="/images/town-map.jpg" alt="" className="absolute inset-0 size-full select-none object-cover" draggable={false} />

            {houses.map((h) => {
                if (h.map_x == null || h.map_y == null) return null;
                const selected = h.slug === value;

                return (
                    <button
                        key={h.slug}
                        type="button"
                        disabled={h.taken}
                        onClick={() => onChange(h.slug)}
                        aria-label={h.taken ? `${h.name}, lived in by ${h.owner}` : `Live in ${h.name}`}
                        aria-pressed={selected}
                        title={h.taken ? `${h.name} (${h.owner} lives here)` : h.name}
                        className="group absolute -translate-x-1/2 -translate-y-1/2 outline-none"
                        style={{ left: `${h.map_x}%`, top: `${h.map_y}%` }}
                    >
                        <span
                            className={`grid size-8 place-items-center rounded-full border-2 text-base shadow-lg transition-transform sm:size-10 sm:text-lg ${
                                h.taken
                                    ? 'cursor-not-allowed border-slate-400 bg-slate-700 opacity-70'
                                    : selected
                                      ? 'scale-125 border-amber-300 bg-amber-500 ring-4 ring-amber-300/50'
                                      : 'border-emerald-300 bg-emerald-600/90 group-hover:scale-125 group-focus-visible:scale-125'
                            }`}
                        >
                            {h.taken ? '🔒' : selected ? '✅' : '🏠'}
                        </span>
                        {(selected || !h.taken) && (
                            <span
                                className={`pointer-events-none absolute left-1/2 top-full mt-0.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/90 px-2 py-0.5 text-[10px] font-semibold text-white sm:text-xs ${
                                    selected ? 'block' : 'hidden group-hover:block group-focus-visible:block'
                                }`}
                            >
                                {h.name}
                            </span>
                        )}
                    </button>
                );
            })}

            <div className="pointer-events-none absolute bottom-2 left-2 flex gap-3 rounded-lg bg-slate-950/85 px-3 py-1.5 text-xs text-white">
                <span>🏠 Free</span>
                <span>🔒 Taken</span>
            </div>
        </div>
    );
}