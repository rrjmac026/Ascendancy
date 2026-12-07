import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { formatMoney } from '@/lib/format';
import ScopedLayout from '@/layouts/scoped-layout';
import type { ConflictDistrict, ConflictFaction, ConflictRow } from '@/types/game';

type Props = {
    scope: 'mine' | 'all';
    open: ConflictRow[];
    recent: ConflictRow[];
    districts: ConflictDistrict[];
    targets: ConflictFaction[];
    my_faction: { slug: string; name: string; is_leader: boolean } | null;
    can_declare: boolean;
    blocked_reason: string | null;
    declare_cost: number;
};

type MyResult = 'win' | 'loss' | 'stalemate';

const card = 'rounded-2xl border border-white/10 bg-slate-900/80 p-5';
const field = 'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';

const PHASE_LABEL: Record<ConflictRow['phase'], string> = {
    preparation: 'Preparing',
    active: 'Fighting',
    ending: 'Ending',
    resolved: 'Finished',
};

const PHASE_STYLE: Record<ConflictRow['phase'], string> = {
    preparation: 'bg-amber-400/15 text-amber-300 ring-amber-400/30',
    active: 'bg-red-500/15 text-red-300 ring-red-500/40',
    ending: 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
    resolved: 'bg-slate-700/30 text-slate-400 ring-slate-600/30',
};

const RESULT_LABEL: Record<MyResult, string> = {
    win: '🏆 WIN',
    loss: '💀 LOSS',
    stalemate: '⚖ STALEMATE',
};

const RESULT_STYLE: Record<MyResult, string> = {
    win: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/40',
    loss: 'bg-red-500/15 text-red-300 ring-red-500/40',
    stalemate: 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
};

/** Result of a finished war from my faction's point of view. Null if it's not resolved or my faction wasn't in it. */
function resultFor(c: ConflictRow, myFaction: Props['my_faction']): MyResult | null {
    if (!myFaction || c.phase !== 'resolved') return null;
    const involved = c.attacker.slug === myFaction.slug || c.defender.slug === myFaction.slug;
    if (!involved) return null;
    if (c.winner_name === null) return 'stalemate';

    return c.winner_name === myFaction.name ? 'win' : 'loss';
}

/** Same faction name = same color as on the town map. */
const hueOf = (s: string) => {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
};
const colorOf = (name: string) => `hsl(${hueOf(name)} 70% 55%)`;

function formatLeft(total: number): string {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function Stat({ icon, value, label }: { icon: string; value: string | number; label: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3">
            <p className="text-xl">{icon}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-400">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
        </div>
    );
}

function ConflictCard({ c, scope, result }: { c: ConflictRow; scope: 'mine' | 'all'; result: MyResult | null }) {
    const done = c.phase === 'resolved';
    const live = c.phase === 'active';

    return (
        <li>
            <Link
                href={`/conflicts/${c.id}${scope === 'all' ? '?scope=all' : ''}`}
                className={`group block rounded-2xl border bg-slate-900/80 p-4 transition hover:-translate-y-0.5 hover:border-amber-400 ${
                    live ? 'border-red-500/50 shadow-[0_0_30px_-12px_#ef4444]' : 'border-white/10'
                }`}
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">📍 {c.district}</span>
                    <div className="flex items-center gap-2">
                        {result && (
                            <span className={`rounded-full px-3 py-1 text-xs font-bold tracking-wide ring-1 ${RESULT_STYLE[result]}`}>
                                {RESULT_LABEL[result]}
                            </span>
                        )}
                        <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${PHASE_STYLE[c.phase]}`}>
                            {live && <span className="size-1.5 animate-pulse rounded-full bg-red-400" />}
                            {PHASE_LABEL[c.phase]}
                            {!done && c.seconds_left > 0 && <span className="font-mono">· {formatLeft(c.seconds_left)}</span>}
                        </span>
                    </div>
                </div>

                <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <p className={`truncate text-right text-lg font-bold ${done && c.winner_name === c.attacker.name ? 'text-amber-300' : 'text-red-300'}`}>
                        {done && c.winner_name === c.attacker.name && '🏆 '}
                        {c.attacker.name}
                    </p>
                    <span className="grid size-10 place-items-center rounded-full border border-white/15 bg-slate-950 text-xs font-black text-slate-400">VS</span>
                    <p className={`truncate text-lg font-bold ${done && c.winner_name === c.defender.name ? 'text-amber-300' : 'text-sky-300'}`}>
                        {c.defender.name}
                        {done && c.winner_name === c.defender.name && ' 🏆'}
                    </p>
                </div>

                {done && (
                    <p className="mt-3 text-center text-xs text-slate-400">
                        {c.winner_name ? `${c.winner_name} took ${c.district}` : 'Stalemate: nobody showed up.'}
                        {c.upset && <span className="ml-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">Upset!</span>}
                    </p>
                )}
                {c.phase === 'preparation' && <p className="mt-3 text-center text-xs text-slate-500">Sign-up is open. Join the roster.</p>}
            </Link>
        </li>
    );
}

function DistrictCard({ d }: { d: ConflictDistrict }) {
    const top = d.leaders[0]?.points ?? 0;

    return (
        <li className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
            <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">📍 {d.name}</p>
                {d.pays && (
                    <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/30">
                        💰 {formatMoney(d.pays.amount)}/h
                    </span>
                )}
            </div>

            {d.leaders.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">Nobody has any influence here. Up for grabs.</p>
            ) : (
                <ul className="mt-3 space-y-2">
                    {d.leaders.map((l) => (
                        <li key={l.faction_name}>
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-2 font-medium">
                                    <span className="size-2.5 rounded-full" style={{ backgroundColor: colorOf(l.faction_name) }} />
                                    {l.faction_name}
                                </span>
                                <span className="font-mono text-slate-400">{l.points}</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                                <div
                                    className="h-full rounded-full"
                                    style={{ width: `${top > 0 ? (l.points / top) * 100 : 0}%`, backgroundColor: colorOf(l.faction_name) }}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {d.leaders.length > 1 && !d.pays && <p className="mt-3 text-xs text-slate-500">⚖ Tied at the top, so it pays nobody.</p>}
        </li>
    );
}

function DeclareForm({ targets, districts, cost }: { targets: ConflictFaction[]; districts: ConflictDistrict[]; cost: number }) {
    // One key per page visit, so a double-click can never declare twice.
    const [key] = useState(() => crypto.randomUUID());
    const [target, setTarget] = useState(targets[0]?.slug ?? '');
    const [district, setDistrict] = useState(districts[0]?.slug ?? '');
    const [busy, setBusy] = useState(false);
    const stake = targets.find((t) => t.slug === target)?.stake ?? 0;

    function submit(e: FormEvent) {
        e.preventDefault();
        if (!target || !district) return;
        if (!confirm(`Declare war? This burns ${formatMoney(cost)}${stake > 0 ? ` and locks a ${formatMoney(stake)} stake (lost if the defender wins)` : ''}.`)) return;
        router.post(
            '/conflicts',
            { target, district },
            { headers: { 'Idempotency-Key': key }, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
        );
    }

    if (targets.length === 0) return <p className="text-sm text-slate-400">There are no other factions to fight yet.</p>;

    return (
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
                <label htmlFor="target" className="block text-sm font-medium">
                    Target faction
                </label>
                <select id="target" value={target} onChange={(e) => setTarget(e.target.value)} className={field}>
                    {targets.map((t) => (
                        <option key={t.slug} value={t.slug}>
                            {t.name}
                            {(t.stake ?? 0) > 0 ? ` 🔒 ${formatMoney(t.stake ?? 0)}` : ''}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="district" className="block text-sm font-medium">
                    District
                </label>
                <select id="district" value={district} onChange={(e) => setDistrict(e.target.value)} className={field}>
                    {districts.map((d) => (
                        <option key={d.slug} value={d.slug}>
                            {d.name}
                        </option>
                    ))}
                </select>
            </div>
            <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-50"
            >
                {busy ? 'Declaring...' : `⚔ Declare (${formatMoney(cost)}${stake > 0 ? ` + ${formatMoney(stake)} stake` : ''})`}
            </button>
            {stake > 0 && (
                <p className="text-xs text-amber-300 sm:col-span-3">
                    🔒 Stake: {formatMoney(stake)} is locked until the war ends. Win and you get it back. Lose and the defender keeps it.
                </p>
            )}
        </form>
    );
}

type Tab = 'open' | 'districts' | 'history';

export default function ConflictsIndex({ scope, open, recent, districts, targets, my_faction, can_declare, blocked_reason, declare_cost }: Props) {
    const [tab, setTab] = useState<Tab>('open');

    const held = districts.filter((d) => d.leaders.length > 0).length;
    const payout = districts.reduce((sum, d) => sum + (d.pays?.amount ?? 0), 0);

    const results = recent.map((c) => resultFor(c, my_faction));
    const tally = {
        win: results.filter((r) => r === 'win').length,
        loss: results.filter((r) => r === 'loss').length,
        stalemate: results.filter((r) => r === 'stalemate').length,
    };
    const hasTally = tally.win + tally.loss + tally.stalemate > 0;

    const tabs: { id: Tab; label: string; count?: number }[] = [
        { id: 'open', label: '⚔ Open wars', count: open.length },
        { id: 'districts', label: '🗺 Districts' },
        { id: 'history', label: '📜 History', count: recent.length },
    ];

    return (
        <ScopedLayout
            scope={scope}
            title="Conflicts"
            scene={{ place: 'conflicts', npc: { name: 'Cmdr. Reyes', icon: '🎖️' }, line: 'Every district has a price. See who is fighting for what.' }}
        >
            <div className="space-y-5">
                <div>
                    <h1 className="text-2xl font-bold">{scope === 'all' ? 'War Room' : 'My conflicts'}</h1>
                    {my_faction && <p className="text-sm text-slate-400">Your faction: {my_faction.name}</p>}
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <Stat icon="⚔️" value={open.length} label="Wars right now" />
                    <Stat icon="🏴" value={`${held}/${districts.length}`} label="Districts held" />
                    <Stat icon="💰" value={formatMoney(payout)} label="Paid out per hour" />
                </div>

                {scope === 'mine' && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Declare a conflict</h2>
                        <div className="mt-3">
                            {can_declare ? <DeclareForm targets={targets} districts={districts} cost={declare_cost} /> : <p className="text-sm text-slate-400">{blocked_reason}</p>}
                        </div>
                        <p className="mt-3 text-xs text-slate-500">
                            Burns {formatMoney(declare_cost)} from the faction treasury. Only members who joined before the declaration can fight.
                        </p>
                    </div>
                )}

                {/* tabs */}
                <div role="tablist" className="flex gap-1 rounded-full border border-white/10 bg-slate-950/70 p-1">
                    {tabs.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={tab === t.id}
                            onClick={() => setTab(t.id)}
                            className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition ${
                                tab === t.id ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            {t.label}
                            {t.count !== undefined && t.count > 0 && (
                                <span className={`rounded-full px-2 py-0.5 text-xs ${tab === t.id ? 'bg-slate-950/20' : 'bg-slate-800'}`}>{t.count}</span>
                            )}
                        </button>
                    ))}
                </div>

                {tab === 'open' &&
                    (open.length === 0 ? (
                        <div className={`${card} text-center`}>
                            <p className="text-3xl">🕊️</p>
                            <p className="mt-2 text-sm text-slate-400">{scope === 'all' ? 'The city is quiet. For now.' : 'Your faction is not at war.'}</p>
                        </div>
                    ) : (
                        <ul className="space-y-3">
                            {open.map((c) => (
                                <ConflictCard key={c.id} c={c} scope={scope} result={null} />
                            ))}
                        </ul>
                    ))}

                {tab === 'districts' && (
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {districts.map((d) => (
                            <DistrictCard key={d.slug} d={d} />
                        ))}
                    </ul>
                )}

                {tab === 'history' &&
                    (recent.length === 0 ? (
                        <div className={`${card} text-center`}>
                            <p className="text-3xl">📜</p>
                            <p className="mt-2 text-sm text-slate-400">No finished conflicts yet.</p>
                        </div>
                    ) : (
                        <>
                            {hasTally && (
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-center">
                                        <p className="font-mono text-2xl font-bold text-emerald-300">{tally.win}</p>
                                        <p className="text-xs text-slate-400">Wins</p>
                                    </div>
                                    <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-center">
                                        <p className="font-mono text-2xl font-bold text-red-300">{tally.loss}</p>
                                        <p className="text-xs text-slate-400">Losses</p>
                                    </div>
                                    <div className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-center">
                                        <p className="font-mono text-2xl font-bold text-slate-300">{tally.stalemate}</p>
                                        <p className="text-xs text-slate-400">Stalemates</p>
                                    </div>
                                </div>
                            )}
                            <ul className="space-y-3">
                                {recent.map((c, i) => (
                                    <ConflictCard key={c.id} c={c} scope={scope} result={results[i]} />
                                ))}
                            </ul>
                        </>
                    ))}
            </div>
        </ScopedLayout>
    );
}