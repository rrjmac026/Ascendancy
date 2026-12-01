import { Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import SceneFrame from '@/components/scene-frame';
import type { InventoryEntry } from '@/types/game';

type Props = {
    slots_used: number;
    slots_total: number;
    items: InventoryEntry[];
    cooldowns: Record<string, number>; // seconds remaining at page load
};

const ICONS: Record<string, string> = { consumable: '🧃', equipment: '🛡️', tool: '🔧', material: '🧱' };

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Counts down from the server's value; resets whenever fresh props arrive. */
function useSecondsLeft(initial: number) {
    const [left, setLeft] = useState(initial);
    useEffect(() => {
        setLeft(initial);
        if (initial <= 0) return;
        const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => clearInterval(id);
    }, [initial]);
    return left;
}

function ItemCard({ entry, cooldown }: { entry: InventoryEntry; cooldown: number }) {
    const { item, quantity } = entry;
    const left = useSecondsLeft(cooldown);
    const [busy, setBusy] = useState(false);
    const [confirming, setConfirming] = useState(false);

    const post = (action: 'use' | 'discard') =>
        router.post(
            `/inventory/${item.slug}/${action}`,
            { quantity: 1 },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => {
                    setBusy(false);
                    setConfirming(false);
                },
            },
        );

    const effects = Object.entries(item.effects ?? {}).filter(([, v]) => typeof v === 'number');

    return (
        <article className="flex gap-3 rounded-xl border border-slate-700 bg-slate-900/80 p-3">
            <div className="relative grid size-14 flex-none place-items-center rounded-xl bg-slate-800 text-3xl">
                {ICONS[item.category] ?? '📦'}
                <span className="absolute -bottom-1 -right-1 rounded-full bg-amber-400 px-1.5 text-xs font-bold text-slate-950">×{quantity}</span>
            </div>

            <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{item.name}</h3>
                {item.description && <p className="text-sm text-slate-400">{item.description}</p>}
                <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                    <span className="rounded border border-slate-600 px-1.5 text-slate-400 capitalize">{item.category}</span>
                    {effects.map(([k, v]) => (
                        <span key={k} className="rounded border border-emerald-600 px-1.5 text-emerald-400">
                            +{String(v)} {k.replace(/_/g, ' ')}
                        </span>
                    ))}
                    {left > 0 && <span className="rounded border border-cyan-500 px-1.5 text-cyan-300">⏳ {mmss(left)}</span>}
                </div>
            </div>

            <div className="flex flex-none flex-col items-end justify-center gap-1.5">
                {item.usable && (
                    <button
                        type="button"
                        disabled={busy || left > 0}
                        onClick={() => post('use')}
                        className="rounded-lg bg-amber-400 px-4 py-1.5 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                    >
                        Use
                    </button>
                )}
                {confirming ? (
                    <div className="flex gap-1">
                        <button type="button" disabled={busy} onClick={() => post('discard')} className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold hover:bg-red-500 disabled:opacity-50">
                            Discard 1
                        </button>
                        <button type="button" onClick={() => setConfirming(false)} className="rounded-lg border border-slate-600 px-2.5 py-1 text-xs">
                            Keep
                        </button>
                    </div>
                ) : (
                    <button type="button" onClick={() => setConfirming(true)} className="text-xs text-slate-400 hover:text-red-400">
                        Discard
                    </button>
                )}
            </div>
        </article>
    );
}

export default function InventoryIndex({ slots_used, slots_total, items, cooldowns }: Props) {
    const pct = slots_total > 0 ? Math.min(100, (slots_used / slots_total) * 100) : 0;

    return (
        <SceneFrame
            title="Backpack"
            place="inventory"
            npc={{ name: 'Backpack', icon: '🎒' }}
            line="Light enough to carry, heavy enough to matter. What do you need?"
        >
            <div className="mb-4">
                <div className="flex justify-between text-sm">
                    <span className="font-medium">Slots</span>
                    <span className="text-slate-400">
                        {slots_used} / {slots_total}
                    </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                </div>
            </div>

            {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-600 p-8 text-center">
                    <p className="text-slate-300">Your backpack is empty.</p>
                    <Link href="/shops" className="mt-2 inline-block text-sm text-amber-400 hover:underline">
                        Visit the Market to buy supplies
                    </Link>
                </div>
            ) : (
                <div className="grid gap-3">
                    {items.map((entry) => (
                        <ItemCard key={entry.item.slug} entry={entry} cooldown={entry.item.cooldown_key ? (cooldowns[entry.item.cooldown_key] ?? 0) : 0} />
                    ))}
                </div>
            )}
        </SceneFrame>
    );
}