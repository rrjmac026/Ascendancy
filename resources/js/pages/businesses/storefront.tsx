import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { StorefrontRow } from '@/types/game';

type Props = {
    business: { slug: string; name: string };
    rows: StorefrontRow[];
};

/** "25.50" -> 2550, using string math (no floats). Assumes two decimal places. */
function toMinor(text: string): number | null {
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
    if (!m) return null;
    return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

/** 2550 -> "25.50" (no floats). */
function fromMinor(n: number): string {
    return `${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`;
}

function Row({ row, base }: { row: StorefrontRow; base: string }) {
    const [text, setText] = useState(row.unit_price !== null ? fromMinor(row.unit_price) : fromMinor(row.base_price));
    const [busy, setBusy] = useState(false);
    const minor = toMinor(text);
    const listed = row.unit_price !== null;

    function save(e: FormEvent) {
        e.preventDefault();
        if (minor === null || minor <= 0) return;
        router.post(
            `${base}/storefront`,
            { item: row.slug, unit_price: minor },
            { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
        );
    }

    return (
        <li className="rounded-lg border border-slate-800 bg-slate-950 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <p className="font-semibold">
                        {row.name} <span className="font-mono text-sm text-amber-400">x{row.quantity}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                        Reference price {formatMoney(row.base_price)}
                        {listed ? ` · selling at ${formatMoney(row.unit_price as number)}` : ' · not for sale'}
                    </p>
                </div>
                {listed && (
                    <button
                        type="button"
                        onClick={() => router.delete(`${base}/storefront/${row.slug}`, { preserveScroll: true })}
                        className="rounded-md border border-slate-700 px-3 py-1 text-xs hover:border-amber-400"
                    >
                        Take off sale
                    </button>
                )}
            </div>

            {row.tradable ? (
                <form onSubmit={save} className="mt-3 flex items-end gap-2">
                    <div className="flex-1">
                        <label className="block text-xs text-slate-400">Price per unit</label>
                        <input
                            type="text"
                            inputMode="decimal"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-amber-400"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy || minor === null || minor <= 0}
                        className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                    >
                        {listed ? 'Update price' : 'Put on sale'}
                    </button>
                </form>
            ) : (
                <p className="mt-2 text-xs text-slate-500">This item cannot be sold.</p>
            )}
        </li>
    );
}

export default function Storefront({ business, rows }: Props) {
    const base = `/businesses/${business.slug}`;

    return (
        <GameLayout title={`${business.name} storefront`}>
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href={base} className="text-sm text-slate-400 hover:text-amber-400">
                    ← {business.name}
                </Link>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                    <h1 className="text-xl font-semibold">Storefront</h1>
                    <p className="mt-1 text-sm text-slate-400">
                        Set a price on anything in your storage. Other players buy it on the Market, and the money goes straight into your
                        business treasury.
                    </p>
                </div>

                {rows.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
                        Your storage is empty. Produce or store some goods first.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {rows.map((r) => (
                            <Row key={`${r.slug}:${r.unit_price}`} row={r} base={base} />
                        ))}
                    </ul>
                )}
            </div>
        </GameLayout>
    );
}