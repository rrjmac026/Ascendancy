import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { FactionApplication, FactionDetail, FactionMe, FactionMember } from '@/types/game';

type Props = {
    faction: FactionDetail;
    members: FactionMember[];
    applications: FactionApplication[];
    treasury: { balance: number } | null;
    me: FactionMe;
    in_other_faction: boolean;
};

const LEADER_LEVEL = 100;

/** Rank choices a leader can assign (matches the default ranks created with every faction). */
const ASSIGNABLE_RANKS = [
    { level: 50, name: 'Officer' },
    { level: 10, name: 'Member' },
];

/** "25.50" -> 2550, using string math (no floats). Assumes two decimal places. */
function toMinor(text: string): number | null {
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
    if (!m) return null;
    return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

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

const card = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
const small = 'rounded-md border border-slate-700 px-3 py-1 text-xs hover:border-amber-400';

export default function FactionShow({ faction, members, applications, treasury, me, in_other_faction }: Props) {
    const isMember = me.status === 'active';
    const isPending = me.status === 'pending';
    const isLeader = isMember && me.level >= LEADER_LEVEL;

    return (
        <GameLayout title={faction.name}>
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href="/factions" className="text-sm text-slate-400 hover:text-amber-400">
                    ← All factions
                </Link>

                <div className={card}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <h1 className="text-2xl font-bold">{faction.name}</h1>
                            <p className="text-sm text-slate-400">
                                {faction.type_label}
                                {faction.founder_name && ` · founded by ${faction.founder_name}`}
                            </p>
                        </div>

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
                                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                            >
                                Apply to join
                            </button>
                        )}
                    </div>
                    {faction.description && <p className="mt-3 text-sm text-slate-300">{faction.description}</p>}
                    {isMember && <p className="mt-3 text-xs text-slate-500">Your rank: {me.rank}</p>}
                    {isLeader && (
                        <p className="mt-1 text-xs text-slate-500">
                            You are the leader. Use “Make leader” on a member below to hand over leadership before leaving.
                        </p>
                    )}
                    {isPending && <p className="mt-3 text-xs text-slate-500">Your application is waiting for approval.</p>}
                    {in_other_faction && !isMember && !isPending && (
                        <p className="mt-3 text-xs text-slate-500">You are already in another organization.</p>
                    )}
                </div>

                {treasury && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Treasury</h2>
                        <p className="mt-1 font-mono text-2xl font-bold text-amber-400">{formatMoney(treasury.balance)}</p>
                        <div className="mt-4 space-y-3">
                            <MoneyForm label="Deposit" action={`/factions/${faction.slug}/deposit`} />
                            {me.can_withdraw && <MoneyForm label="Withdraw" action={`/factions/${faction.slug}/withdraw`} />}
                        </div>
                    </div>
                )}

                {applications.length > 0 && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Applications</h2>
                        <ul className="mt-3 space-y-2">
                            {applications.map((a) => (
                                <li key={a.membership_id} className="flex items-center justify-between gap-3 text-sm">
                                    <span>{a.character_name}</span>
                                    <span className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => router.post(`/factions/memberships/${a.membership_id}/approve`, {}, { preserveScroll: true })}
                                            className={small}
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

                <div className={card}>
                    <h2 className="text-lg font-semibold">Members ({members.length})</h2>
                    <ul className="mt-3 divide-y divide-slate-800">
                        {members.map((m) => (
                            <li key={m.membership_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                                <span>
                                    {m.character_name}
                                    {m.is_me && <span className="ml-2 text-xs text-amber-400">(you)</span>}
                                </span>
                                <span className="flex flex-wrap items-center justify-end gap-3">
                                    {isLeader && !m.is_me ? (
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
                                    ) : (
                                        <span className="text-xs text-slate-400">{m.rank}</span>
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
                                            Make leader
                                        </button>
                                    )}

                                    {me.can_kick && !m.is_me && m.level < me.level && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                confirm(`Remove ${m.character_name}?`) &&
                                                router.post(`/factions/memberships/${m.membership_id}/kick`, {}, { preserveScroll: true })
                                            }
                                            className={small}
                                        >
                                            Remove
                                        </button>
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </GameLayout>
    );
}