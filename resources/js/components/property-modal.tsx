import { router } from '@inertiajs/react';
import { useState } from 'react';
import { formatMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';
import { propertyIcon } from '@/lib/property';
import type { MapLocation, PropertyMe } from '@/types/game';

type Props = { location: MapLocation; me: PropertyMe; onClose: () => void };

const pretty = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function PropertyModal({ location: l, me, onClose }: Props) {
    const [busy, setBusy] = useState(false);
    const [purpose, setPurpose] = useState<'business' | 'hq'>('business');

    const isHome = l.type === 'home';
    const price = l.price ?? 0;
    const taken = !!l.owner_name;
    const f = me.faction;

    const occupied = isHome && !taken && !!l.others_live_here;
    const canMe = !taken && !occupied && price <= me.available && me.owned < me.max_owned;
    const canFaction = !isHome && !taken && f !== null && f.can_buy && price <= f.treasury && !(purpose === 'hq' && f.has_hq);

    function buy(buyer: 'me' | 'faction') {
        setBusy(true);
        router.post(
            `/properties/${l.id}/buy`,
            { buyer, purpose: isHome ? 'home' : buyer === 'me' ? 'business' : purpose },
            {
                headers: idempotencyHeaders(newIdempotencyKey()),
                preserveScroll: true,
                onSuccess: onClose,
                onFinish: () => setBusy(false),
            },
        );
    }

    let hint: string | null = null;
    if (occupied) hint = 'Someone lives here, so it is not for sale right now.';
    else if (!taken) {
        if (price > me.available) hint = 'You cannot afford this yet.';
        else if (me.owned >= me.max_owned) hint = `You already own ${me.max_owned} buildings (the maximum).`;
    }

    return (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
            <div
                role="dialog"
                aria-modal="true"
                className="w-full max-w-md rounded-2xl border-2 border-amber-400 bg-slate-900 p-5 shadow-[0_0_50px_-10px_#ffa90a]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-xl font-bold text-amber-400">
                            {propertyIcon(l)} {l.name}
                        </h2>
                        <p className="text-xs capitalize text-slate-400">
                            {l.type.replace('_', ' ')} · {pretty(l.district_slug)}
                            {isHome && l.capacity && l.capacity > 1 ? ` · fits ${l.capacity}` : ''}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" className="size-9 shrink-0 rounded-lg border border-white/15 hover:border-amber-400">
                        ✕
                    </button>
                </div>

                <p className="mt-4 font-mono text-2xl font-bold text-amber-400">{formatMoney(price)}</p>
                {isHome && (
                    <p className="mt-1 text-xs text-slate-300">
                        👥 {l.residents ?? 0} / {l.capacity ?? 1} living here
                        {(l.residents ?? 0) >= (l.capacity ?? 1) ? ' · full' : ''}
                    </p>
                )}

                {taken ? (
                    <p className="mt-3 text-sm text-slate-300">
                        {l.owner_kind === 'faction' ? '🏴' : '👤'} Owned by <span className="font-semibold">{l.owner_name}</span>
                        {l.purpose === 'hq' ? ' · Headquarters' : l.purpose === 'home' ? ' · Home' : l.purpose === 'business' ? ' · Business site' : ''}
                        {l.is_mine && <span className="ml-2 text-amber-400">(yours)</span>}
                    </p>
                ) : (
                    <div className="mt-4 space-y-3">
                        <p className="text-xs text-slate-400">
                            Your wallet: {formatMoney(me.available)} · You own {me.owned} / {me.max_owned}
                        </p>

                        {f && !isHome && (
                            <label className="flex items-center gap-2 text-xs text-slate-400">
                                Faction use:
                                <select
                                    value={purpose}
                                    onChange={(e) => setPurpose(e.target.value as 'business' | 'hq')}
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
                                disabled={!canMe || busy}
                                onClick={() => buy('me')}
                                className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40"
                            >
                                Buy for myself
                            </button>
                            {f && !isHome && (
                                <button
                                    type="button"
                                    disabled={!canFaction || busy}
                                    onClick={() => buy('faction')}
                                    title={f.can_buy ? undefined : 'Your rank cannot spend the faction treasury'}
                                    className="rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                                >
                                    Buy for {f.name}
                                </button>
                            )}
                        </div>
                        {hint && <p className="text-xs text-red-300">{hint}</p>}
                    </div>
                )}
            </div>
        </div>
    );
}