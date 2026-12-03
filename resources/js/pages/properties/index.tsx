import { Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';
import type { PropertyMe, PropertyRow } from '@/types/game';


type Props = { scope: 'mine' | 'all'; properties: PropertyRow[]; me: PropertyMe };
type Purpose = 'hq' | 'business' | 'home';

const TYPE_ICON: Record<string, string> = { business: '🏢', workplace: '🏭', home: '🏠', market: '🛒', training: '🏋️', strategic: '⚓' };

export default function PropertiesIndex({ scope, properties, me }: Props) {
    const [purpose, setPurpose] = useState<Record<number, Purpose>>({});
    const [busy, setBusy] = useState<number | null>(null);

    const byDistrict = useMemo(() => {
        const groups = new Map<string, PropertyRow[]>();
        properties.forEach((p) => groups.set(p.district, [...(groups.get(p.district) ?? []), p]));
        return [...groups.entries()];
    }, [properties]);

    function buy(p: PropertyRow, buyer: 'me' | 'faction') {
         const chosen: Purpose = p.type === 'home' ? 'home' : buyer === 'me' ? 'business' : (purpose[p.id] ?? 'business');
        setBusy(p.id);
        router.post(
            `/properties/${p.id}/buy`,
            { buyer, purpose: chosen },
            { headers: idempotencyHeaders(newIdempotencyKey()), preserveScroll: true, onFinish: () => setBusy(null) },
        );
    }

    return (
        <GameLayout title="Properties">
            <div className="mx-auto max-w-4xl space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">{scope === 'all' ? 'Property Office' : 'My properties'}</h1>
                        <p className="text-sm text-slate-400">
                            {scope === 'all'
                                ? 'Buy a building as a business site, or as your faction\u2019s headquarters. The price is paid once and is not refunded.'
                                : 'Buildings you own.'}
                        </p>
                    </div>
                    <div className="text-right text-sm">
                        <p className="font-mono font-bold text-amber-400">{formatMoney(me.available)}</p>
                        <p className="text-xs text-slate-400">
                            You own {me.owned} / {me.max_owned}
                        </p>
                        {me.faction && (
                            <p className="text-xs text-slate-400">
                                {me.faction.name} treasury: {formatMoney(me.faction.treasury)}
                                {me.faction.has_hq && ' · has HQ'}
                            </p>
                        )}
                    </div>
                </div>

                {byDistrict.length === 0 && (
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
                        <p>{scope === 'all' ? 'No buildings are for sale right now.' : 'You do not own any buildings yet.'}</p>
                        {scope === 'mine' && (
                            <Link href="/properties?scope=all" className="mt-3 inline-block font-semibold text-amber-400 hover:underline">
                                Browse the Property Office →
                            </Link>
                        )}
                    </div>
                )}

                {byDistrict.map(([district, rows]) => (
                    <section key={district} className="space-y-3">
                        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">{district}</h2>
                        <ul className="grid gap-3 sm:grid-cols-2">
                            {rows.map((p) => {
                                const taken = p.owner_name !== null;
                                const chosen = purpose[p.id] ?? 'business';
                                const f = me.faction;
                                const canMe = !taken && p.price <= me.available && me.owned < me.max_owned;
                                const canFaction =
                                    !taken && f !== null && f.can_buy && p.price <= f.treasury && !(chosen === 'hq' && f.has_hq);

                                return (
                                    <li key={p.id} className={`rounded-xl border bg-slate-900 p-4 ${p.is_mine ? 'border-amber-400' : 'border-slate-800'}`}>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="font-semibold">
                                                    {TYPE_ICON[p.type] ?? '🏢'} {p.name}
                                                </p>
                                                <p className="text-xs capitalize text-slate-400">{p.type}</p>
                                            </div>
                                            <p className="font-mono text-sm font-bold text-amber-400">{formatMoney(p.price)}</p>
                                        </div>

                                        {taken ? (
                                            <p className="mt-3 text-sm text-slate-300">
                                                {p.owner_kind === 'faction' ? '🏴' : '👤'} Owned by <span className="font-semibold">{p.owner_name}</span>
                                                {p.purpose === 'hq' ? ' · Headquarters' : ' · Business site'}
                                                {p.is_mine && <span className="ml-2 text-amber-400">(yours)</span>}
                                            </p>
                                        ) : (
                                            <div className="mt-3 space-y-2">
                                                {f && (
                                                    <label className="flex items-center gap-2 text-xs text-slate-400">
                                                        Faction use:
                                                        <select
                                                            value={chosen}
                                                            onChange={(e) => setPurpose({ ...purpose, [p.id]: e.target.value as Purpose })}
                                                            className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                                                        >
                                                            <option value="business">Business site</option>
                                                            <option value="hq">Headquarters</option>
                                                        </select>
                                                    </label>
                                                )}
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={!canMe || busy === p.id}
                                                        onClick={() => buy(p, 'me')}
                                                        className="rounded-md bg-amber-500 px-3 py-1.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                                                    >
                                                        Buy for myself
                                                    </button>
                                                    {f && (
                                                        <button
                                                            type="button"
                                                            disabled={!canFaction || busy === p.id}
                                                            onClick={() => buy(p, 'faction')}
                                                            title={f.can_buy ? undefined : 'Your rank cannot spend the faction treasury'}
                                                            className="rounded-md border border-amber-400 px-3 py-1.5 text-sm font-semibold text-amber-300 hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                                                        >
                                                            Buy for {f.name}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                ))}
            </div>
        </GameLayout>
    );
}