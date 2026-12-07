import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { formatMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';
import { propertyIcon } from '@/lib/property';
import type { ActiveConflict, MapDistrict, MapLocation, PropertyMe } from '@/types/game';
import { factionColor } from '@/components/town-map';

type Props = {
    location: MapLocation;
    me: PropertyMe;
    district?: MapDistrict;
    war?: ActiveConflict;
    onWatch?: (c: ActiveConflict) => void;
    onClose: () => void;
};

const pretty = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function Tile({ icon, value, label, color }: { icon: string; value: string | number; label: string; color?: string }) {
    return (
        <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-center">
            <p className="text-base">{icon}</p>
            <p className="truncate text-sm font-bold" style={color ? { color } : undefined}>
                {value}
            </p>
            <p className="truncate text-[10px] uppercase tracking-wide text-slate-500">{label}</p>
        </div>
    );
}

export default function PropertyModal({ location: l, me, district, war, onWatch, onClose }: Props) {
    const [busy, setBusy] = useState(false);
    const [purpose, setPurpose] = useState<'business' | 'hq'>('business');

    const isHome = l.type === 'home';
    const price = l.price ?? 0;
    const taken = !!l.owner_name;
    const f = me.faction;
    const isFactionSite = taken && l.owner_kind === 'faction' && !!l.faction_slug;
    const color = isFactionSite ? factionColor(l.owner_name!) : null;
    const isMyFaction = isFactionSite && f?.name === l.owner_name;
    const canApply = isFactionSite && f === null;
    const control = district?.controller ?? null;
    const holdsDistrict = !!control && control.name === l.owner_name;
    const involved = !!war && (war.attacker_name === l.owner_name || war.defender_name === l.owner_name);

    function apply() {
        setBusy(true);
        router.post(
            `/factions/${l.faction_slug}/apply`,
            { location_id: l.id },
            {
                preserveScroll: true,
                onSuccess: onClose,
                onFinish: () => setBusy(false),
            },
        );
    }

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
                style={color ? { borderColor: color, boxShadow: `0 0 50px -10px ${color}` } : undefined}
                onClick={(e) => e.stopPropagation()}
            >
                {isFactionSite && (
                    <div
                        className="-mx-5 -mt-5 mb-4 flex items-center gap-4 rounded-t-2xl px-5 py-4"
                        style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} 38%, #0b0d14) 0%, #0b0d14 80%)` }}
                    >
                        <span
                            className="grid size-14 flex-none place-items-center rounded-xl border-2 bg-slate-950/70 text-xl font-black"
                            style={{ borderColor: color!, color: color!, boxShadow: `0 0 18px -4px ${color}` }}
                        >
                            {l.owner_name!.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-lg font-bold">{l.owner_name}</p>
                            <span className="rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: color! }}>
                                {l.purpose === 'hq' ? '🏴 Headquarters' : '🏗️ Business site'}
                            </span>
                        </div>
                    </div>
                )}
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
                    <div className="mt-3 space-y-3">
                        <p className="text-sm text-slate-300">
                            {l.owner_kind === 'faction' ? '🏴' : '👤'} Owned by{' '}
                            <span className="font-semibold" style={color ? { color } : undefined}>
                                {l.owner_name}
                            </span>
                            {l.purpose === 'hq' ? ' · Headquarters' : l.purpose === 'home' ? ' · Home' : l.purpose === 'business' ? ' · Business site' : ''}
                            {l.is_mine && <span className="ml-2 text-amber-400">(yours)</span>}
                        </p>

                        {isFactionSite && (
                            <>
                                <div className="grid grid-cols-3 gap-2">
                                    <Tile icon="👥" value={l.faction_members ?? 0} label="Members" />
                                    <Tile
                                        icon="🗺️"
                                        value={holdsDistrict ? 'Controls it' : control ? control.name : district?.contested ? 'Contested' : 'Unclaimed'}
                                        label={pretty(l.district_slug)}
                                        color={holdsDistrict ? color! : undefined}
                                    />
                                    <Tile
                                        icon={involved ? '⚔️' : war ? '👀' : '🕊️'}
                                        value={involved ? 'At war' : war ? 'War nearby' : 'At peace'}
                                        label="Status"
                                        color={involved ? '#ef4444' : undefined}
                                    />
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Link
                                        href={`/factions/${l.faction_slug}`}
                                        className="rounded-lg border px-4 py-2 text-sm font-semibold hover:brightness-125"
                                        style={{ borderColor: color!, color: color! }}
                                    >
                                        {isMyFaction ? 'Open my faction' : 'View faction'}
                                    </Link>
                                    {war && onWatch && (
                                        <button
                                            type="button"
                                            onClick={() => onWatch(war)}
                                            className="rounded-lg border border-red-500/60 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/10"
                                        >
                                            ⚔ Open war
                                        </button>
                                    )}
                                    {canApply && (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={apply}
                                            className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40"
                                        >
                                            Apply to join
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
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