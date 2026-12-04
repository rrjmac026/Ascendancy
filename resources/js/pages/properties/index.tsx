import { Link, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { formatMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';
import ScopedLayout from '@/layouts/scoped-layout';
import type { PropertyMe, PropertyRow } from '@/types/game';

type Props = { scope: 'mine' | 'all'; properties: PropertyRow[]; me: PropertyMe };
type Purpose = 'hq' | 'business' | 'home';
type Status = 'all' | 'sale' | 'owned';

const TYPE_META: Record<string, { icon: string; accent: string }> = {
    business: { icon: '🏢', accent: '#60a5fa' },
    workplace: { icon: '🏭', accent: '#fb923c' },
    home: { icon: '🏠', accent: '#34d399' },
    market: { icon: '🛒', accent: '#f472b6' },
    training: { icon: '🏋️', accent: '#a78bfa' },
    strategic: { icon: '⚓', accent: '#38bdf8' },
};

const PURPOSE_LABEL: Record<string, string> = { hq: 'Headquarters', business: 'Business site', home: 'Home' };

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

export default function PropertiesIndex({ scope, properties, me }: Props) {
    const [purpose, setPurpose] = useState<Record<number, Purpose>>({});
    const [busy, setBusy] = useState<number | null>(null);
    const [district, setDistrict] = useState<string>('all');
    const [status, setStatus] = useState<Status>('all');

    const districts = useMemo(() => [...new Set(properties.map((p) => p.district))].sort(), [properties]);

    const shown = useMemo(
        () =>
            properties
                .filter((p) => district === 'all' || p.district === district)
                .filter((p) => status === 'all' || (status === 'sale' ? p.owner_name === null : p.owner_name !== null))
                .sort((a, b) => a.price - b.price),
        [properties, district, status],
    );

    const forSale = properties.filter((p) => p.owner_name === null).length;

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
        <ScopedLayout
            scope={scope}
            title="Properties"
            scene={{ place: 'properties', npc: { name: 'Mr. Okafor', icon: '🧑‍💼' }, line: 'Location, location, location. Take your pick.' }}
        >
            <div className="space-y-5">
                <div>
                    <h1 className="text-2xl font-bold">{scope === 'all' ? 'Property Office' : 'My properties'}</h1>
                    <p className="text-sm text-slate-400">
                        {scope === 'all'
                            ? 'Buy a building as a home, a business site, or your faction’s headquarters. The price is paid once and not refunded.'
                            : 'Buildings you own.'}
                    </p>
                </div>

                <div className={`grid gap-3 ${me.faction ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                    <Stat icon="💰" value={formatMoney(me.available)} label="Your balance" />
                    <Stat icon="🏗️" value={`${me.owned}/${me.max_owned}`} label="Buildings owned" />
                    {scope === 'all' && <Stat icon="🏷️" value={forSale} label="For sale" />}
                    {me.faction && (
                        <Stat icon="🏴" value={formatMoney(me.faction.treasury)} label={me.faction.has_hq ? `${me.faction.name} · has HQ` : `${me.faction.name} treasury`} />
                    )}
                </div>

                {/* filters */}
                {properties.length > 0 && (
                    <div className="space-y-3">
                        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                            <Chip active={district === 'all'} onClick={() => setDistrict('all')}>
                                All districts
                            </Chip>
                            {districts.map((d) => (
                                <Chip key={d} active={district === d} onClick={() => setDistrict(d)}>
                                    {d}
                                </Chip>
                            ))}
                        </div>

                        {scope === 'all' && (
                            <div className="flex gap-1 rounded-full border border-white/10 bg-slate-950/70 p-1 sm:w-fit">
                                {(
                                    [
                                        ['all', 'Everything'],
                                        ['sale', '🏷️ For sale'],
                                        ['owned', '🔒 Owned'],
                                    ] as [Status, string][]
                                ).map(([id, label]) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setStatus(id)}
                                        className={`flex-1 rounded-full px-4 py-1.5 text-sm font-semibold transition sm:flex-none ${
                                            status === id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {properties.length === 0 && (
                    <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-8 text-center">
                        <p className="text-3xl">{scope === 'all' ? '🏚️' : '🔑'}</p>
                        <p className="mt-2 text-sm text-slate-400">{scope === 'all' ? 'No buildings are for sale right now.' : 'You do not own any buildings yet.'}</p>
                        {scope === 'mine' && (
                            <Link href="/properties?scope=all" className="mt-3 inline-block text-sm font-semibold text-amber-400 hover:underline">
                                Browse the Property Office →
                            </Link>
                        )}
                    </div>
                )}

                {properties.length > 0 && shown.length === 0 && (
                    <p className="rounded-2xl border border-white/10 bg-slate-900/80 p-6 text-center text-sm text-slate-400">Nothing matches those filters.</p>
                )}

                <ul className="grid gap-3 sm:grid-cols-2">
                    {shown.map((p) => {
                        const meta = TYPE_META[p.type] ?? { icon: '🏢', accent: '#94a3b8' };
                        const taken = p.owner_name !== null;
                        const chosen = purpose[p.id] ?? 'business';
                        const f = me.faction;
                        const canMe = !taken && p.price <= me.available && me.owned < me.max_owned;
                        const canFaction = !taken && f !== null && f.can_buy && p.price <= f.treasury && !(chosen === 'hq' && f.has_hq);
                        const affordable = p.price <= me.available;

                        return (
                            <li
                                key={p.id}
                                className={`overflow-hidden rounded-2xl border bg-slate-900/80 transition hover:-translate-y-0.5 ${
                                    p.is_mine ? 'border-amber-400 shadow-[0_0_30px_-14px_#fbbf24]' : 'border-white/10'
                                }`}
                            >
                                <div className="h-1" style={{ backgroundColor: meta.accent }} />
                                <div className="p-4">
                                    <div className="flex items-start gap-3">
                                        <span
                                            className="grid size-12 shrink-0 place-items-center rounded-xl text-2xl"
                                            style={{ backgroundColor: `${meta.accent}22`, boxShadow: `inset 0 0 0 1px ${meta.accent}55` }}
                                        >
                                            {meta.icon}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-semibold">{p.name}</p>
                                            <p className="text-xs capitalize text-slate-400">
                                                {p.type} · 📍 {p.district}
                                            </p>
                                        </div>
                                        <span
                                            className={`shrink-0 rounded-full px-3 py-1 font-mono text-sm font-bold ${
                                                taken ? 'bg-slate-800 text-slate-400' : affordable ? 'bg-amber-400/15 text-amber-300' : 'bg-red-500/10 text-red-300'
                                            }`}
                                        >
                                            {formatMoney(p.price)}
                                        </span>
                                    </div>

                                    {taken ? (
                                        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                                            <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">
                                                {p.owner_kind === 'faction' ? '🏴' : '👤'} {p.owner_name}
                                            </span>
                                            {p.purpose && <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-400">{PURPOSE_LABEL[p.purpose] ?? p.purpose}</span>}
                                            {p.is_mine && <span className="rounded-full bg-amber-400/15 px-3 py-1 font-semibold text-amber-300">Yours</span>}
                                        </div>
                                    ) : (
                                        <div className="mt-4 space-y-3">
                                            <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">● For sale</span>

                                            {f && p.type !== 'home' && (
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
                                                    className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40"
                                                >
                                                    {busy === p.id ? 'Buying...' : 'Buy for myself'}
                                                </button>
                                                {f && p.type !== 'home' && (
                                                    <button
                                                        type="button"
                                                        disabled={!canFaction || busy === p.id}
                                                        onClick={() => buy(p, 'faction')}
                                                        title={f.can_buy ? undefined : 'Your rank cannot spend the faction treasury'}
                                                        className="rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-300 hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40"
                                                    >
                                                        Buy for {f.name}
                                                    </button>
                                                )}
                                            </div>

                                            {!affordable && <p className="text-xs text-red-300">You can&apos;t afford this one yet.</p>}
                                        </div>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </ScopedLayout>
    );
}