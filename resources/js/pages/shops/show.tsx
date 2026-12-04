import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';
import type { Shop, ShopListing, Wallet } from '@/types/game';
import PublicLayout from '@/layouts/public-layout';
import SceneFrame from '@/components/scene-frame';

type Props = {
    shop: Shop;
    wallet: Wallet;
};

type RowProps = {
    shop: Shop;
    listing: ShopListing;
    available: number;
};

function ListingRow({ shop, listing, available }: RowProps) {
    const [quantity, setQuantity] = useState(1);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const total = listing.price * quantity;
    const affordable = total <= available;

    function buy() {
        setError(null);

        router.post(
            `/shops/${shop.slug}/buy`,
            { item: listing.item.slug, quantity },
            {
                headers: idempotencyHeaders(newIdempotencyKey()),
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onError: (errors) => {
                    // Rule errors ("game") already show in the top banner.
                    const message = Object.entries(errors)
                        .filter(([key]) => key !== 'game')
                        .map(([, value]) => value)
                        .join(' ');
                    setError(message || null);
                },
            },
        );
    }

    return (
        <li className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0 flex-1">
                <p className="font-medium">{listing.item.name}</p>
                {listing.item.description && (
                    <p className="text-sm text-slate-400">{listing.item.description}</p>
                )}
                <p className="mt-1 text-xs capitalize text-slate-500">{listing.item.category}</p>
                {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
            </div>

            <div className="flex items-center gap-3">
                <span className="font-mono text-sm text-amber-400">{formatMoney(listing.price)}</span>

                <input
                    type="number"
                    min={1}
                    max={99}
                    value={quantity}
                    onChange={(e) => {
                        const next = Math.floor(Number(e.target.value)) || 1;
                        setQuantity(Math.min(99, Math.max(1, next)));
                    }}
                    aria-label={`Quantity of ${listing.item.name}`}
                    className="w-16 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-sm"
                />

                <button
                    type="button"
                    onClick={buy}
                    disabled={busy || !shop.is_open || !affordable}
                    className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {!affordable ? 'Too expensive' : `Buy ${formatMoney(total)}`}
                </button>
            </div>
        </li>
    );
}

export default function ShopPage({ shop, wallet }: Props) {
    const listings = shop.items ?? [];

    return (
        <SceneFrame
            title={shop.name}
            place="shops"
            npc={{ name: 'Ms. Adaeze', icon: '👩‍💼' }}
            line="Take your time. Everything is priced fair."
        >
            <Link href="/shops" className="text-sm text-amber-400 hover:underline">
                &larr; All shops
            </Link>

            <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold">{shop.name}</h1>
                    {shop.location && <p className="text-sm text-slate-500">{shop.location}</p>}
                    {shop.description && <p className="mt-2 text-sm text-slate-400">{shop.description}</p>}
                </div>

                <div className="text-right">
                    <p className="text-xs uppercase tracking-wide text-slate-500">Available</p>
                    <p className="font-mono text-xl text-amber-400">{formatMoney(wallet.available)}</p>
                </div>
            </div>

            {!shop.is_open && (
                <p className="mt-4 rounded-md border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-300">
                    This shop is closed.
                </p>
            )}

            <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 px-6">
                {listings.length === 0 ? (
                    <p className="py-6 text-sm text-slate-400">Nothing for sale here.</p>
                ) : (
                    <ul className="divide-y divide-slate-800">
                        {listings.map((listing) => (
                            <ListingRow
                                key={listing.item.slug}
                                shop={shop}
                                listing={listing}
                                available={wallet.available}
                            />
                        ))}
                    </ul>
                )}
            </section>
        </SceneFrame>
    );
}