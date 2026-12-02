import { router } from '@inertiajs/react';
import { useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { MarketListing } from '@/types/game';

type Props = {
    listings: MarketListing[];
    available: number;
};

function ListingRow({ l }: { l: MarketListing }) {
    const [qty, setQty] = useState('1');
    const [busy, setBusy] = useState(false);
    const amount = Number(qty);
    const valid = Number.isInteger(amount) && amount >= 1 && amount <= l.available;

    function buy() {
        if (!valid) return;
        router.post(
            `/market/listings/${l.id}/buy`,
            { quantity: amount },
            {
                headers: { 'Idempotency-Key': crypto.randomUUID() },
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );
    }

    return (
        <li className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="font-semibold">{l.item_name}</p>
                    <p className="text-xs text-slate-400">
                        Sold by {l.business_name} · {l.available} in stock
                    </p>
                    {l.description && <p className="mt-1 text-sm text-slate-400">{l.description}</p>}
                </div>
                <p className="font-mono text-lg font-bold text-amber-400">{formatMoney(l.unit_price)}</p>
            </div>

            <div className="mt-3 flex items-center gap-2">
                {l.is_mine ? (
                    <span className="text-xs text-slate-500">This is your business.</span>
                ) : (
                    <>
                        <input
                            type="number"
                            min={1}
                            max={l.available}
                            value={qty}
                            onChange={(e) => setQty(e.target.value)}
                            aria-label="Quantity"
                            className="w-24 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400"
                        />
                        <button
                            type="button"
                            onClick={buy}
                            disabled={busy || !valid}
                            className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                        >
                            Buy{valid ? ` (${formatMoney(l.unit_price * amount)})` : ''}
                        </button>
                    </>
                )}
            </div>
        </li>
    );
}

export default function MarketIndex({ listings, available }: Props) {
    return (
        <GameLayout title="Market">
            <div className="mx-auto max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-xl font-semibold">Player market</h1>
                    <p className="font-mono text-sm text-amber-400">You have {formatMoney(available)}</p>
                </div>

                {listings.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
                        Nothing is for sale right now. Business owners list goods from their storefront.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {listings.map((l) => (
                            <ListingRow key={l.id} l={l} />
                        ))}
                    </ul>
                )}
            </div>
        </GameLayout>
    );
}