import { Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import type { ConflictContributor, ConflictDetail, ConflictMe } from '@/types/game';

type Props = {
    conflict: ConflictDetail;
    me: ConflictMe;
    contributors: ConflictContributor[];
};

const card = 'rounded-xl border border-slate-800 bg-slate-900 p-5';

const PHASE: Record<ConflictDetail['phase'], string> = {
    preparation: 'Preparation: fighting has not started',
    active: 'Fighting',
    ending: 'Counting the results...',
    resolved: 'Finished',
};

function formatLeft(total: number): string {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function ConflictShow({ conflict, me, contributors }: Props) {
    const [left, setLeft] = useState(conflict.seconds_left);
    const [busy, setBusy] = useState(false);
    const done = conflict.phase === 'resolved';

    // Reset the clock whenever the server sends new numbers.
    useEffect(() => {
        setLeft(conflict.seconds_left);
    }, [conflict.seconds_left, conflict.phase]);

    useEffect(() => {
        if (done) return;
        const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => clearInterval(id);
    }, [done]);

    // Refresh scores and phase while the conflict is still going.
    useEffect(() => {
        if (done) return;
        const id = setInterval(() => router.reload({ only: ['conflict', 'me', 'contributors'] }), 8000);
        return () => clearInterval(id);
    }, [done]);

    const a = conflict.attacker.score;
    const d = conflict.defender.score;
    const pct = a + d === 0 ? 50 : Math.round((a / (a + d)) * 100);
    const s = conflict.summary;

    function fight() {
        router.post(`/conflicts/${conflict.id}/fight`, {}, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
        });
    }

    return (
        <GameLayout title="Conflict">
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href="/conflicts" className="text-sm text-slate-400 hover:text-amber-400">
                    ← All conflicts
                </Link>

                <div className={card}>
                    <p className="text-xs text-slate-400">Fight for {conflict.district}</p>
                    <h1 className="mt-1 text-2xl font-bold">
                        {conflict.attacker.name} <span className="text-slate-500">vs</span> {conflict.defender.name}
                    </h1>
                    <p className="mt-2 text-sm text-slate-300">
                        {PHASE[conflict.phase]}
                        {!done && left > 0 && <span className="ml-2 font-mono font-bold text-amber-400">{formatLeft(left)}</span>}
                    </p>

                    <div className="mt-4">
                        <div className="flex justify-between text-sm font-semibold">
                            <span className="text-red-300">
                                {conflict.attacker.name}: {a}
                            </span>
                            <span className="text-sky-300">
                                {conflict.defender.name}: {d}
                            </span>
                        </div>
                        <div className="mt-1 flex h-3 overflow-hidden rounded-full bg-sky-500/70">
                            <div className="bg-red-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                    </div>
                </div>

                {me.side && !done && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Your fight</h2>
                        <p className="mt-1 text-sm text-slate-400">
                            You are on the {me.side === 'attacker' ? conflict.attacker.name : conflict.defender.name} side.
                            {me.actions > 0 && ` You have earned ${me.points} points in ${me.actions} actions.`}
                        </p>
                        <button
                            type="button"
                            onClick={fight}
                            disabled={!me.can_fight || busy}
                            className="mt-3 rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-40"
                        >
                            ⚔ Fight ({me.energy_cost} energy)
                        </button>
                        {!me.can_fight && conflict.phase === 'preparation' && (
                            <p className="mt-2 text-xs text-slate-500">Fighting opens when the preparation timer ends.</p>
                        )}
                        {!me.can_fight && conflict.phase === 'active' && (
                            <p className="mt-2 text-xs text-slate-500">You joined after this conflict was declared, so you can only watch.</p>
                        )}
                    </div>
                )}

                {done && s && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Result</h2>
                        <p className="mt-1 text-sm">
                            {s.outcome === 'stalemate'
                                ? 'Stalemate. Nobody fought, so nothing changed.'
                                : `${conflict.winner_name} won ${conflict.district}.`}
                        </p>
                        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                                <dt className="text-xs text-slate-400">{conflict.attacker.name}</dt>
                                <dd className="font-mono">
                                    {s.attacker_combat} combat + {s.attacker_total - s.attacker_combat} from influence = {s.attacker_total}
                                </dd>
                            </div>
                            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                                <dt className="text-xs text-slate-400">{conflict.defender.name}</dt>
                                <dd className="font-mono">
                                    {s.defender_combat} combat + {s.defender_total - s.defender_combat} from influence = {s.defender_total}
                                </dd>
                            </div>
                        </dl>
                        {s.influence_gain > 0 && (
                            <p className="mt-3 text-xs text-slate-400">
                                Winner gains {s.influence_gain} influence here. Loser loses up to {s.influence_loss}.
                            </p>
                        )}
                        {s.top_character && (
                            <p className="mt-1 text-xs text-slate-400">
                                Top fighter: {s.top_character} · {s.participants} took part.
                            </p>
                        )}
                    </div>
                )}

                <div className={card}>
                    <h2 className="text-lg font-semibold">Top fighters</h2>
                    {contributors.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">Nobody has fought yet.</p>
                    ) : (
                        <ul className="mt-2 divide-y divide-slate-800 text-sm">
                            {contributors.map((c) => (
                                <li key={c.character_name} className="flex items-center justify-between gap-3 py-2">
                                    <span>
                                        {c.character_name}
                                        {c.is_me && <span className="ml-2 text-xs text-amber-400">(you)</span>}
                                        <span className="ml-2 text-xs text-slate-500">{c.faction_name}</span>
                                    </span>
                                    <span className="font-mono text-amber-400">
                                        {c.points} <span className="text-xs text-slate-500">({c.actions}x)</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </GameLayout>
    );
}