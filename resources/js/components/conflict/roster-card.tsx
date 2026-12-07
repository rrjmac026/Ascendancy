import { router } from '@inertiajs/react';
import { useState } from 'react';
import { card } from '@/components/conflict/shared';
import type { ConflictRoster } from '@/types/game';

type Props = { conflictId: number; phase: string; roster: ConflictRoster };

const STATUS = {
    in: { label: 'In roster', cls: 'text-emerald-400' },
    benched: { label: 'Benched', cls: 'text-amber-400' },
    none: { label: 'No response', cls: 'text-slate-500' },
} as const;

export default function RosterCard({ conflictId, phase, roster }: Props) {
    const [busy, setBusy] = useState(false);
    const open = phase === 'preparation';

    function post(path: string, data: Record<string, unknown> = {}) {
        router.post(`/conflicts/${conflictId}/${path}`, data as never, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
        });
    }

    if (!roster.side) return null;

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">War roster</h2>
            <p className="mt-1 text-sm text-slate-400">
                {roster.roster_count} / {roster.roster_max} fighters signed up. Your war power: <span className="font-mono text-amber-400">{roster.my_power}</span>
                {open ? ' (locked in when the war starts)' : ''}
            </p>

            {roster.status === 'in' && <p className="mt-2 text-sm font-semibold text-emerald-400">✔ You're on the roster.</p>}
            {roster.status === 'benched' && <p className="mt-2 text-sm font-semibold text-amber-400">Your leader benched you for this war.</p>}
            {!roster.eligible && <p className="mt-2 text-xs text-slate-500">You joined the faction after this war was declared, so you can only watch.</p>}

            <div className="mt-3 flex gap-2">
                {roster.can_join && (
                    <button type="button" disabled={busy} onClick={() => post('join')} className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40">
                        ⚔ Join the war
                    </button>
                )}
                {roster.can_withdraw && (
                    <button type="button" disabled={busy} onClick={() => post('withdraw')} className="rounded-md border border-white/15 px-4 py-2 text-sm text-slate-300 hover:border-red-400 disabled:opacity-40">
                        Leave roster
                    </button>
                )}
            </div>

            {roster.is_leader && roster.members && (
                <div className="mt-5">
                    <div className="flex justify-between text-xs uppercase tracking-wide text-slate-500">
                        <span>Your members</span>
                        <span>Roster power: {roster.total_power}</span>
                    </div>
                    <ul className="mt-2 divide-y divide-slate-800 text-sm">
                        {roster.members.map((m) => (
                            <li key={m.character_id} className="flex items-center justify-between gap-3 py-2">
                                <span>
                                    {m.name}
                                    {m.inactive ? (
                                        <span className="ml-2 text-xs text-slate-500" title={m.last_seen_at ? `Last seen ${new Date(m.last_seen_at).toLocaleString()}` : 'Never seen'}>
                                            💤 inactive
                                        </span>
                                    ) : (
                                        <span className="ml-2 text-xs text-emerald-400">● online</span>
                                    )}
                                    {!m.eligible && <span className="ml-2 text-xs text-slate-500">(joined late)</span>}
                                </span>
                                <span className="flex items-center gap-3">
                                    <span className={`text-xs ${STATUS[m.status].cls}`}>{STATUS[m.status].label}</span>
                                    <span className="w-12 text-right font-mono text-amber-400">{m.power}</span>
                                    {open && m.status !== 'none' && (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => post('roster', { character_id: m.character_id, benched: m.status === 'in' })}
                                            className="rounded border border-white/15 px-2 py-1 text-xs hover:border-amber-400 disabled:opacity-40"
                                        >
                                            {m.status === 'in' ? 'Bench' : 'Restore'}
                                        </button>
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}