import { Link } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import ScopedLayout from '@/layouts/scoped-layout';
import { formatMoney } from '@/lib/format';
import type { BusinessSummary } from '@/types/game';

type Props = {
    scope: 'mine' | 'all';
    businesses: BusinessSummary[];
    can_found: boolean;
    founding_cost: number;
};

/** Same name = same color everywhere. */
const hueOf = (s: string) => {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
};

const iconOf = (typeLabel: string) => {
    const t = typeLabel.toLowerCase();
    if (t.includes('foundry') || t.includes('forge') || t.includes('steel')) return '🏭';
    if (t.includes('workshop') || t.includes('craft')) return '🔧';
    if (t.includes('farm')) return '🌾';
    if (t.includes('shop') || t.includes('store')) return '🏪';
    return '🏢';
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

function BusinessCard({ b, all }: { b: BusinessSummary; all: boolean }) {
    // Only the owner can open a business, so other people's are display-only.
    const openable = !all || b.is_mine;
    const accent = `hsl(${hueOf(b.type_label)} 70% 55%)`;

    const body = (
        <>
            <div className="h-1" style={{ backgroundColor: accent }} />
            <div className="p-4">
                <div className="flex items-start gap-3">
                    <span
                        className="grid size-12 shrink-0 place-items-center rounded-xl text-2xl"
                        style={{ backgroundColor: `color-mix(in srgb, ${accent} 15%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${accent} 40%, transparent)` }}
                    >
                        {iconOf(b.type_label)}
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{b.name}</p>
                        <p className="text-xs" style={{ color: accent }}>
                            {b.type_label}
                        </p>
                    </div>
                    {b.is_mine && all && <span className="shrink-0 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300">Yours</span>}
                </div>

                {b.description && <p className="mt-3 line-clamp-2 text-sm text-slate-400">{b.description}</p>}

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">📍 {b.location_name ?? 'No building'}</span>
                    {all && b.owner_name && <span className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">👤 {b.owner_name}</span>}
                    {openable && <span className="ml-auto font-semibold text-amber-300 group-hover:underline">Manage →</span>}
                </div>
            </div>
        </>
    );

    const base = 'group block overflow-hidden rounded-2xl border bg-slate-900/80 transition';

    return openable ? (
        <Link href={`/businesses/${b.slug}`} className={`${base} hover:-translate-y-0.5 hover:border-amber-400 ${b.is_mine && all ? 'border-amber-400/60' : 'border-white/10'}`}>
            {body}
        </Link>
    ) : (
        <div className={`${base} border-white/10`}>{body}</div>
    );
}

export default function BusinessesIndex({ scope, businesses, can_found, founding_cost }: Props) {
    const all = scope === 'all';
    const [type, setType] = useState('all');
    const [mineOnly, setMineOnly] = useState(false);

    const types = useMemo(() => [...new Set(businesses.map((b) => b.type_label))].sort(), [businesses]);
    const shown = useMemo(
        () => businesses.filter((b) => (type === 'all' || b.type_label === type) && (!mineOnly || b.is_mine)),
        [businesses, type, mineOnly],
    );

    const mine = businesses.filter((b) => b.is_mine).length;
    const owners = new Set(businesses.map((b) => b.owner_name).filter(Boolean)).size;
    const withBuilding = businesses.filter((b) => b.location_name).length;

    return (
        <ScopedLayout
            scope={scope}
            title="Businesses"
            scene={{
                place: 'businesses',
                npc: { name: 'Ms. Valdez', icon: '👩‍💼' },
                line: 'Every business here started as an idea. Browse the district or start your own.',
            }}
        >
            <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold">{all ? 'Business District' : 'My businesses'}</h1>
                        <p className="text-sm text-slate-400">
                            {all ? 'Every business in Port Meridian. You can only manage your own.' : 'Stock them, set prices and let them produce while you are away.'}
                        </p>
                    </div>
                    {can_found && (
                        <Link
                            href="/businesses/create"
                            className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110"
                        >
                            ＋ Start one ({formatMoney(founding_cost)})
                        </Link>
                    )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <Stat icon="🏢" value={businesses.length} label={all ? 'Businesses in town' : 'Businesses owned'} />
                    {all ? <Stat icon="👥" value={owners} label="Owners" /> : <Stat icon="📍" value={withBuilding} label="With a building" />}
                    {all ? <Stat icon="⭐" value={mine} label="Yours" /> : <Stat icon="💰" value={formatMoney(founding_cost)} label="Cost to start another" />}
                </div>

                {/* filters */}
                {businesses.length > 1 && (
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                        <Chip active={type === 'all'} onClick={() => setType('all')}>
                            All types
                        </Chip>
                        {types.map((t) => (
                            <Chip key={t} active={type === t} onClick={() => setType(t)}>
                                {iconOf(t)} {t}
                            </Chip>
                        ))}
                        {all && mine > 0 && (
                            <Chip active={mineOnly} onClick={() => setMineOnly((v) => !v)}>
                                ⭐ Mine only
                            </Chip>
                        )}
                    </div>
                )}

                {businesses.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-8 text-center">
                        <p className="text-3xl">{all ? '🏗️' : '💡'}</p>
                        <p className="mt-2 text-sm text-slate-400">
                            {all
                                ? 'No businesses have opened yet.'
                                : 'You do not own a business yet. Start a foundry or a workshop, stock it with materials, and let it produce goods while you are away.'}
                        </p>
                    </div>
                ) : shown.length === 0 ? (
                    <p className="rounded-2xl border border-white/10 bg-slate-900/80 p-6 text-center text-sm text-slate-400">Nothing matches those filters.</p>
                ) : (
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {shown.map((b) => (
                            <li key={b.slug}>
                                <BusinessCard b={b} all={all} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </ScopedLayout>
    );
}