import { router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import SceneFrame from '@/components/scene-frame';
import { formatMoney } from '@/lib/format';
import type { MarketListing } from '@/types/game';

type Props = {
    listings: MarketListing[];
    available: number;
};

type Sort = 'cheap' | 'expensive' | 'stock';

/** Same name = same color everywhere. */
const hueOf = (s: string) => {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
};

function Stat({ icon, value, label }: { icon: string; value: string | number; label: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3">
            <p className="text-xl">{icon}</p>
            <p className="mt-1 truncate font-mono text-xl font-bold text-amber-400">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
        </div>
    );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                active ? 'bg-amber-400 text-slate-950' : 'border border-white/10 bg-slate-900/80 text-slate-300 hover:border-amber-400 hover:text-white'
            }`}
        >
            {children}
        </button>
    );
}

function ListingCard({ l, available }: { l: MarketListing; available: number }) {
    const [qty, setQty] = useState(1);
    const [busy, setBusy] = useState(false);

    const accent = `hsl(${hueOf(l.business_name)} 70% 55%)`;
    const total = l.unit_price * qty;
    const affordable = total <= available;
    const low = l.available <= 3;

    const set = (n: number) => setQty(Math.min(l.available, Math.max(1, Math.floor(n) || 1)));

    function buy() {
        router.post(
            `/market/listings/${l.id}/buy`,
            { quantity: qty },
            {
                headers: { 'Idempotency-Key': crypto.randomUUID() },
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );
    }

    return (
        <li className={`overflow-hidden rounded-2xl border bg-slate-900/80 transition hover:-translate-y-0.5 ${l.is_mine ? 'border-amber-400/60' : 'border-white/10'}`}>
            <div className="h-1" style={{ backgroundColor: accent }} />
            <div className="p-4">
                <div className="flex items-start gap-3">
                    <span
                        className="grid size-12 shrink-0 place-items-center rounded-xl text-2xl"
                        style={{ backgroundColor: `color-mix(in srgb, ${accent} 15%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 40%, transparent)` }}
                    >
                        📦
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{l.item_name}</p>
                        <p className="truncate text-xs" style={{ color: accent }}>
                            🏢 {l.business_name}
                        </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-400/15 px-3 py-1 font-mono text-sm font-bold text-amber-300">{formatMoney(l.unit_price)}</span>
                </div>

                {l.description && <p className="mt-3 line-clamp-2 text-sm text-slate-400">{l.description}</p>}

                <p className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${low ? 'bg-red-500/15 text-red-300' : 'bg-slate-800 text-slate-300'}`}>
                    {low ? `🔥 Only ${l.available} left` : `${l.available} in stock`}
                </p>

                <div className="mt-4">
                    {l.is_mine ? (
                        <p className="rounded-lg bg-slate-800/70 px-3 py-2 text-center text-xs text-slate-400">This is your business. Manage it from your storefront.</p>
                    ) : (
                        <div className="flex items-center gap-2">
                            <div className="flex items-center overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
                                <button
                                    type="button"
                                    onClick={() => set(qty - 1)}
                                    disabled={qty <= 1}
                                    aria-label="Less"
                                    className="px-3 py-2 text-lg hover:bg-slate-800 disabled:opacity-30"
                                >
                                    −
                                </button>
                                <input
                                    type="number"
                                    min={1}
                                    max={l.available}
                                    value={qty}
                                    onChange={(e) => set(Number(e.target.value))}
                                    aria-label="Quantity"
                                    className="w-12 bg-transparent text-center text-sm outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => set(qty + 1)}
                                    disabled={qty >= l.available}
                                    aria-label="More"
                                    className="px-3 py-2 text-lg hover:bg-slate-800 disabled:opacity-30"
                                >
                                    ＋
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => set(l.available)}
                                className="rounded-lg border border-white/10 px-2.5 py-2 text-xs font-semibold text-slate-300 hover:border-amber-400"
                            >
                                Max
                            </button>
                            <button
                                type="button"
                                onClick={buy}
                                disabled={busy || !affordable}
                                className="flex-1 rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {busy ? 'Buying...' : !affordable ? 'Too expensive' : `Buy · ${formatMoney(total)}`}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </li>
    );
}

export default function MarketIndex({ listings, available }: Props) {
    const [query, setQuery] = useState('');
    const [seller, setSeller] = useState('all');
    const [sort, setSort] = useState<Sort>('cheap');

    const sellers = useMemo(() => [...new Set(listings.map((l) => l.business_name))].sort(), [listings]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return listings
            .filter((l) => seller === 'all' || l.business_name === seller)
            .filter((l) => q === '' || l.item_name.toLowerCase().includes(q) || l.business_name.toLowerCase().includes(q))
            .sort((a, b) => (sort === 'cheap' ? a.unit_price - b.unit_price : sort === 'expensive' ? b.unit_price - a.unit_price : b.available - a.available));
    }, [listings, query, seller, sort]);

    return (
        <SceneFrame
            title="Market"
            place="market"
            npc={{ name: 'Old Tomas', icon: '🧑‍🌾' }}
            line="Fresh goods from the city's own businesses. Take a look."
        >
            <div className="space-y-5">
                <div>
                    <h1 className="text-2xl font-bold">Player market</h1>
                    <p className="text-sm text-slate-400">Goods made and sold by the businesses of Port Meridian.</p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <Stat icon="💰" value={formatMoney(available)} label="Your balance" />
                    <Stat icon="📦" value={listings.length} label="Listings" />
                    <Stat icon="🏢" value={sellers.length} label="Sellers" />
                </div>

                {listings.length > 0 && (
                    <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                            <input
                                type="search"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="🔍 Search items or sellers"
                                className="min-w-0 flex-1 rounded-full border border-white/10 bg-slate-950/70 px-4 py-2 text-sm outline-none focus:border-amber-400"
                            />
                            <select
                                value={sort}
                                onChange={(e) => setSort(e.target.value as Sort)}
                                aria-label="Sort"
                                className="rounded-full border border-white/10 bg-slate-950/70 px-4 py-2 text-sm outline-none focus:border-amber-400"
                            >
                                <option value="cheap">Cheapest first</option>
                                <option value="expensive">Priciest first</option>
                                <option value="stock">Most in stock</option>
                            </select>
                        </div>

                        {sellers.length > 1 && (
                            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                                <Chip active={seller === 'all'} onClick={() => setSeller('all')}>
                                    All sellers
                                </Chip>
                                {sellers.map((s) => (
                                    <Chip key={s} active={seller === s} onClick={() => setSeller(s)}>
                                        {s}
                                    </Chip>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {listings.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-8 text-center">
                        <p className="text-3xl">🧺</p>
                        <p className="mt-2 text-sm text-slate-400">Nothing is for sale right now. Business owners list goods from their storefront.</p>
                    </div>
                ) : shown.length === 0 ? (
                    <p className="rounded-2xl border border-white/10 bg-slate-900/80 p-6 text-center text-sm text-slate-400">Nothing matches your search.</p>
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {shown.map((l) => (
                            <ListingCard key={l.id} l={l} available={available} />
                        ))}
                    </ul>
                )}
            </div>
        </SceneFrame>
    );
}