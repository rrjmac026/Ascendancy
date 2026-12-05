import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { FactionApplication, FactionDetail, FactionDistrictHeld, FactionMe, FactionMember, FactionRecentWar, FactionRecord } from '@/types/game';

type TreasuryEntry = {
    id: number;
    type: string;
    direction: 'in' | 'out';
    amount: number; // minor units
    balance_after: number | null;
    actor_name: string | null;
    reason: string | null;
    created_at: string | null;
};

type Props = {
    faction: FactionDetail;
    members: FactionMember[];
    applications: FactionApplication[];
    treasury: { balance: number } | null;
    treasury_log: TreasuryEntry[];
    me: FactionMe;
    in_other_faction: boolean;
    record: FactionRecord;
    recent_wars: FactionRecentWar[];
    districts_held: FactionDistrictHeld[];
    reserve: number | null;
    war_stake: { current: number; min: number; max: number; can_set: boolean } | null;
};

const LEADER_LEVEL = 100;

/** Rank choices a leader can assign (matches the default ranks created with every faction). */
const ASSIGNABLE_RANKS = [
    { level: 50, name: 'Officer' },
    { level: 10, name: 'Member' },
];

/** Treasury log: label and icon per transaction type. */
const LOG_TYPE: Record<string, { icon: string; label: string }> = {
    treasury_deposit: { icon: '📥', label: 'Deposit' },
    treasury_withdrawal: { icon: '📤', label: 'Withdrawal' },
    district_income: { icon: '🏴', label: 'District income' },
    conflict_declaration: { icon: '⚔', label: 'War declaration' },
    troop_recruitment: { icon: '🪖', label: 'Troop recruitment' },
    property_purchase: { icon: '🏗️', label: 'Property purchase' },
    war_stake: { icon: '🔒', label: 'War stake' },
};

/** Same faction name = same color as on the town map and the conflicts page. */
const hueOf = (s: string) => {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
};

/** "25.50" -> 2550, using string math (no floats). Assumes two decimal places. */
function toMinor(text: string): number | null {
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
    if (!m) return null;
    return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

const card = 'rounded-2xl border border-white/10 bg-slate-900/80 p-5';
const small = 'rounded-md border border-slate-700 px-3 py-1 text-xs hover:border-amber-400';

function MoneyForm({ label, action, disabled }: { label: string; action: string; disabled?: boolean }) {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const minor = toMinor(text);

    function submit(e: FormEvent) {
        e.preventDefault();
        if (minor === null || minor <= 0) return;
        router.post(
            action,
            { amount: minor },
            {
                headers: { 'Idempotency-Key': crypto.randomUUID() },
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => setText(''),
            },
        );
    }

    return (
        <form onSubmit={submit} className="flex items-end gap-2">
            <div className="flex-1">
                <label className="block text-xs text-slate-400">{label}</label>
                <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400"
                />
            </div>
            <button
                type="submit"
                disabled={disabled || busy || minor === null || minor <= 0}
                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
                {label}
            </button>
        </form>
    );
}

function Avatar({ name, color, size = 'size-9' }: { name: string; color: string; size?: string }) {
    return (
        <span
            className={`grid ${size} flex-none place-items-center rounded-full border-2 bg-slate-800 text-xs font-bold`}
            style={{ borderColor: color, color }}
        >
            {name.slice(0, 2).toUpperCase()}
        </span>
    );
}

function Stat({ icon, value, label }: { icon: string; value: string | number; label: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3">
            <p className="text-lg">{icon}</p>
            <p className="mt-1 truncate font-mono text-xl font-bold text-amber-400">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
        </div>
    );
}

function TreasuryLog({ log }: { log: TreasuryEntry[] }) {
    const when = (iso: string | null) =>
        iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">📒 Treasury log</h2>
            <p className="mt-1 text-xs text-slate-500">Every deposit, withdrawal and expense. Latest 50. Only members can see this.</p>

            {log.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No treasury activity yet.</p>
            ) : (
                <ul className="mt-3 divide-y divide-white/5">
                    {log.map((e) => {
                        const meta = LOG_TYPE[e.type] ?? { icon: '💱', label: e.type.replace(/_/g, ' ') };
                        const incoming = e.direction === 'in';

                        return (
                            <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                                <span className="grid size-9 flex-none place-items-center rounded-full bg-slate-800 text-base">{meta.icon}</span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {meta.label}
                                        {e.actor_name && <span className="ml-2 text-xs font-normal text-slate-400">by {e.actor_name}</span>}
                                    </p>
                                    <p className="truncate text-xs text-slate-500">
                                        {when(e.created_at)}
                                        {e.reason ? ` · ${e.reason}` : ''}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className={`font-mono font-bold ${incoming ? 'text-emerald-300' : 'text-red-300'}`}>
                                        {incoming ? '+' : '−'}
                                        {formatMoney(e.amount)}
                                    </p>
                                    {e.balance_after !== null && <p className="font-mono text-[11px] text-slate-500">bal {formatMoney(e.balance_after)}</p>}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

type Tab = 'overview' | 'members' | 'treasury';

export default function FactionShow({ faction, members, applications, treasury, treasury_log, me, in_other_faction, record, recent_wars, districts_held, reserve, war_stake }: Props) {
    const [tab, setTab] = useState<Tab>('overview');

    const isMember = me.status === 'active';
    const isPending = me.status === 'pending';
    const isLeader = isMember && me.level >= LEADER_LEVEL;

    const color = `hsl(${hueOf(faction.name)} 70% 55%)`;
    const leaders = members.filter((m) => m.level >= LEADER_LEVEL);
    const officers = members.filter((m) => m.level < LEADER_LEVEL && m.level >= 50);

    // Members grouped by rank, highest first.
    const groups = [...members]
        .sort((a, b) => b.level - a.level || a.character_name.localeCompare(b.character_name))
        .reduce<Record<string, FactionMember[]>>((acc, m) => {
            (acc[m.rank ?? 'Member'] ??= []).push(m);
            return acc;
        }, {});

    const tabs: { id: Tab; label: string; badge?: number }[] = [
        { id: 'overview', label: '🏴 Overview' },
        { id: 'members', label: '👥 Members', badge: applications.length },
        ...(treasury ? [{ id: 'treasury' as Tab, label: '💰 Treasury' }] : []),
    ];

    return (
        <GameLayout title={faction.name}>
            <div className="mx-auto max-w-4xl space-y-5">
                <Link href="/factions" className="text-sm text-slate-400 hover:text-amber-400">
                    ← All factions
                </Link>

                {/* hero */}
                <div
                    className="relative overflow-hidden rounded-2xl border p-6"
                    style={{
                        borderColor: `color-mix(in srgb, ${color} 55%, transparent)`,
                        background: `linear-gradient(135deg, color-mix(in srgb, ${color} 28%, #0b0d14) 0%, #0b0d14 70%)`,
                    }}
                >
                    <span className="pointer-events-none absolute -right-4 -top-6 select-none text-[9rem] leading-none opacity-10">🏴</span>

                    <div className="relative flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <span
                                className="grid size-16 flex-none place-items-center rounded-2xl border-2 bg-slate-950/70 text-2xl font-black"
                                style={{ borderColor: color, color }}
                            >
                                {faction.name.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                                <h1 className="text-3xl font-bold leading-tight">{faction.name}</h1>
                                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                                    <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-xs font-semibold" style={{ color }}>
                                        {faction.type_label}
                                    </span>
                                    {faction.founder_name && <span className="text-slate-400">Founded by {faction.founder_name}</span>}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {isMember && (
                                <button
                                    type="button"
                                    onClick={() => confirm('Leave this faction?') && router.delete('/factions/membership')}
                                    className={small}
                                >
                                    Leave
                                </button>
                            )}
                            {isPending && (
                                <button type="button" onClick={() => router.delete('/factions/membership')} className={small}>
                                    Cancel application
                                </button>
                            )}
                            {!isMember && !isPending && !in_other_faction && (
                                <button
                                    type="button"
                                    onClick={() => router.post(`/factions/${faction.slug}/apply`)}
                                    className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                                >
                                    Apply to join
                                </button>
                            )}
                        </div>
                    </div>

                    {isPending && <p className="relative mt-4 text-xs text-amber-200/80">⏳ Your application is waiting for approval.</p>}
                    {in_other_faction && !isMember && !isPending && (
                        <p className="relative mt-4 text-xs text-slate-400">You are already in another organization.</p>
                    )}
                </div>

                {/* stats */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Stat icon="👥" value={members.length} label="Members" />
                    {treasury && <Stat icon="💰" value={formatMoney(treasury.balance)} label="Treasury" />}
                    {isMember && <Stat icon="🎖️" value={me.rank ?? '—'} label="Your rank" />}
                    {applications.length > 0 && <Stat icon="📨" value={applications.length} label="Pending applications" />}
                </div>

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
                            {t.badge !== undefined && t.badge > 0 && (
                                <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">{t.badge}</span>
                            )}
                        </button>
                    ))}
                </div>

                {/* OVERVIEW */}
                {tab === 'overview' && (
                    <div className="space-y-4">
                        {/* war record */}
                        <div className={card}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-lg font-semibold">⚔ War record</h2>
                                {record.streak >= 2 && (
                                    <span className="rounded-full bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-300 ring-1 ring-orange-400/30">
                                        🔥 {record.streak} wins in a row
                                    </span>
                                )}
                            </div>

                            {record.total === 0 ? (
                                <p className="mt-3 text-sm text-slate-500">No wars fought yet.</p>
                            ) : (
                                <>
                                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                        <div>
                                            <p className="font-mono text-2xl font-bold text-emerald-300">{record.wins}</p>
                                            <p className="text-xs text-slate-400">Wins</p>
                                        </div>
                                        <div>
                                            <p className="font-mono text-2xl font-bold text-red-300">{record.losses}</p>
                                            <p className="text-xs text-slate-400">Losses</p>
                                        </div>
                                        <div>
                                            <p className="font-mono text-2xl font-bold text-slate-300">{record.stalemates}</p>
                                            <p className="text-xs text-slate-400">Stalemates</p>
                                        </div>
                                        <div>
                                            <p className="font-mono text-2xl font-bold text-amber-400">{record.win_rate}%</p>
                                            <p className="text-xs text-slate-400">Win rate · {record.total} wars</p>
                                        </div>
                                    </div>

                                    <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-red-500/60">
                                        <div className="bg-emerald-400" style={{ width: `${(record.wins / record.total) * 100}%` }} />
                                        <div className="bg-slate-400" style={{ width: `${(record.stalemates / record.total) * 100}%` }} />
                                    </div>

                                    <p className="mt-3 text-xs text-slate-500">
                                        Attacking: {record.as_attacker.wins}W {record.as_attacker.losses}L · Defending: {record.as_defender.wins}W{' '}
                                        {record.as_defender.losses}L. Win rate = wins ÷ all wars, stalemates included.
                                    </p>
                                </>
                            )}
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                            {/* districts held */}
                            <div className={card}>
                                <h2 className="text-lg font-semibold">🗺 Districts held</h2>
                                {districts_held.length === 0 ? (
                                    <p className="mt-3 text-sm text-slate-500">No district under control.</p>
                                ) : (
                                    <ul className="mt-3 space-y-2">
                                        {districts_held.map((d) => (
                                            <li key={d.name} className="flex items-center justify-between gap-2 text-sm">
                                                <span>
                                                    📍 {d.name} <span className="text-xs text-slate-500">· {d.points} influence</span>
                                                </span>
                                                <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                                                    💰 {formatMoney(d.income)}/h
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* recent wars */}
                            <div className={card}>
                                <h2 className="text-lg font-semibold">📜 Recent wars</h2>
                                {recent_wars.length === 0 ? (
                                    <p className="mt-3 text-sm text-slate-500">Nothing yet.</p>
                                ) : (
                                    <ul className="mt-3 space-y-2">
                                        {recent_wars.map((w) => (
                                            <li key={w.id}>
                                                <Link
                                                    href={`/conflicts/${w.id}?scope=all`}
                                                    className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-white/5"
                                                >
                                                    <span
                                                        className={`grid size-7 flex-none place-items-center rounded-md text-xs font-black ${
                                                            w.result === 'win'
                                                                ? 'bg-emerald-500/20 text-emerald-300'
                                                                : w.result === 'loss'
                                                                  ? 'bg-red-500/20 text-red-300'
                                                                  : 'bg-slate-600/30 text-slate-300'
                                                        }`}
                                                    >
                                                        {w.result === 'win' ? 'W' : w.result === 'loss' ? 'L' : '–'}
                                                    </span>
                                                    <span className="min-w-0 flex-1 truncate">
                                                        vs {w.opponent} <span className="text-xs text-slate-500">· {w.district}</span>
                                                    </span>
                                                    <span className="text-xs text-slate-500">{w.role === 'attacker' ? '⚔' : '🛡'}</span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* about */}
                            <div className={card}>
                                <h2 className="text-lg font-semibold">About</h2>
                                <p className="mt-2 text-sm text-slate-300">{faction.description || 'This faction has not written a description yet.'}</p>
                                {isLeader && (
                                    <p className="mt-4 text-xs text-slate-500">
                                        You lead this faction. Use “Make leader” in the Members tab to hand over leadership before leaving.
                                    </p>
                                )}
                            </div>

                            {/* leadership + army */}
                            <div className={card}>
                                <h2 className="text-lg font-semibold">Leadership</h2>
                                <ul className="mt-3 space-y-3">
                                    {[...leaders, ...officers].map((m) => (
                                        <li key={m.membership_id} className="flex items-center gap-3">
                                            <Avatar name={m.character_name} color={color} />
                                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                                {m.character_name}
                                                {m.is_me && <span className="ml-2 text-xs text-amber-400">(you)</span>}
                                            </span>
                                            <span className="text-xs text-slate-400">
                                                {m.level >= LEADER_LEVEL ? '👑 ' : ''}
                                                {m.rank}
                                            </span>
                                        </li>
                                    ))}
                                    {leaders.length + officers.length === 0 && <li className="text-sm text-slate-500">No leadership listed.</li>}
                                </ul>

                                {reserve !== null && (
                                    <p className="mt-4 border-t border-white/10 pt-3 text-sm">
                                        🪖 Troop reserve: <span className="font-mono font-bold text-amber-400">{reserve}</span>
                                        <span className="ml-2 text-xs text-slate-500">only members can see this</span>
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* MEMBERS */}
                {tab === 'members' && (
                    <div className="space-y-4">
                        {applications.length > 0 && (
                            <div className={`${card} border-amber-400/40`}>
                                <h2 className="text-lg font-semibold">📨 Applications ({applications.length})</h2>
                                <ul className="mt-3 space-y-2">
                                    {applications.map((a) => (
                                        <li key={a.membership_id} className="flex items-center justify-between gap-3 text-sm">
                                            <span className="flex items-center gap-3">
                                                <Avatar name={a.character_name} color="#94a3b8" />
                                                <span>
                                                    {a.character_name}
                                                    {a.via && <span className="ml-2 text-xs text-slate-400">🏗️ via {a.via}</span>}
                                                </span>
                                            </span>
                                            <span className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/factions/memberships/${a.membership_id}/approve`, {}, { preserveScroll: true })}
                                                    className="rounded-md bg-emerald-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/factions/memberships/${a.membership_id}/reject`, {}, { preserveScroll: true })}
                                                    className={small}
                                                >
                                                    Reject
                                                </button>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {Object.entries(groups).map(([rank, list]) => (
                            <div key={rank} className={card}>
                                <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">
                                    {rank} <span className="text-slate-500">· {list.length}</span>
                                </h2>
                                <ul className="mt-3 divide-y divide-white/5">
                                    {list.map((m) => (
                                        <li key={m.membership_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                                            <span className="flex items-center gap-3">
                                                <Avatar name={m.character_name} color={color} />
                                                <span>
                                                    {m.character_name}
                                                    {m.is_me && <span className="ml-2 text-xs text-amber-400">(you)</span>}
                                                </span>
                                            </span>

                                            <span className="flex flex-wrap items-center justify-end gap-2">
                                                {isLeader && !m.is_me && (
                                                    <select
                                                        value={m.level}
                                                        onChange={(e) =>
                                                            router.post(
                                                                `/factions/memberships/${m.membership_id}/rank`,
                                                                { level: Number(e.target.value) },
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                        aria-label={`Rank for ${m.character_name}`}
                                                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
                                                    >
                                                        {ASSIGNABLE_RANKS.map((r) => (
                                                            <option key={r.level} value={r.level}>
                                                                {r.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}

                                                {isLeader && !m.is_me && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            confirm(`Make ${m.character_name} the leader? You will become an Officer.`) &&
                                                            router.post(`/factions/memberships/${m.membership_id}/transfer-leadership`, {}, { preserveScroll: true })
                                                        }
                                                        className={small}
                                                    >
                                                        👑 Make leader
                                                    </button>
                                                )}

                                                {me.can_kick && !m.is_me && m.level < me.level && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            confirm(`Remove ${m.character_name}?`) &&
                                                            router.post(`/factions/memberships/${m.membership_id}/kick`, {}, { preserveScroll: true })
                                                        }
                                                        className="rounded-md border border-red-500/40 px-3 py-1 text-xs text-red-300 hover:bg-red-500/10"
                                                    >
                                                        Remove
                                                    </button>
                                                )}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                )}

                {/* TREASURY */}
                {tab === 'treasury' && treasury && (
                    <div className="space-y-4">
                        <div className={card}>
                            <p className="text-xs uppercase tracking-[0.15em] text-slate-400">Faction treasury</p>
                            <p className="mt-1 font-mono text-4xl font-bold text-amber-400">{formatMoney(treasury.balance)}</p>
                            <p className="mt-1 text-xs text-slate-500">Pays for war declarations and troops. District income lands here.</p>

                            <div className="mt-5 space-y-3 border-t border-white/10 pt-5">
                                <MoneyForm label="Deposit" action={`/factions/${faction.slug}/deposit`} />
                                {me.can_withdraw && <MoneyForm label="Withdraw" action={`/factions/${faction.slug}/withdraw`} />}
                            </div>
                        </div>
                        {war_stake && (
                            <div className={card}>
                                <h2 className="text-lg font-semibold">🛡 War stake</h2>
                                <p className="mt-1 text-sm text-slate-300">
                                    Attackers must lock <span className="font-mono font-bold text-amber-400">{formatMoney(war_stake.current)}</span> to declare on you.
                                </p>
                                <p className="text-xs text-slate-500">
                                    Allowed: {formatMoney(war_stake.min)} to {formatMoney(war_stake.max)}. If you win, you keep it. If they win, they get it back.
                                </p>
                                {war_stake.can_set && (
                                    <div className="mt-3">
                                        <MoneyForm label="Set stake" action={`/factions/${faction.slug}/war-stake`} />
                                    </div>
                                )}
                            </div>
                        )}
                        <TreasuryLog log={treasury_log} />
                    </div>
                )}
            </div>
        </GameLayout>
    );
}