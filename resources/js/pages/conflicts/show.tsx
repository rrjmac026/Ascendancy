import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { card, formatLeft } from '@/components/conflict/shared';
import RosterCard from '@/components/conflict/roster-card';
import ScopedLayout from '@/layouts/scoped-layout';
import { formatMoney } from '@/lib/format';
import type { ConflictContributor, ConflictDetail, ConflictOdds, ConflictRoster } from '@/types/game';

type Props = {
    conflict: ConflictDetail;
    roster: ConflictRoster;
    odds: ConflictOdds | null;
    contributors: ConflictContributor[];
};

const PHASE: Record<ConflictDetail['phase'], string> = {
    preparation: 'Sign-up open: join the roster',
    active: 'War in progress',
    ending: 'Counting the results...',
    resolved: 'Finished',
};

export default function ConflictShow({ conflict, roster, odds, contributors }: Props) {
    const [left, setLeft] = useState(conflict.seconds_left);
    const done = conflict.phase === 'resolved';
    const preparing = conflict.phase === 'preparation';
    const scope = usePage().url.includes('scope=all') ? 'all' : 'mine';
    const s = conflict.summary;

    useEffect(() => {
        setLeft(conflict.seconds_left);
    }, [conflict.seconds_left, conflict.phase]);

    useEffect(() => {
        if (done) return;
        const id = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
        return () => clearInterval(id);
    }, [done]);

    // Poll only what exists for the current phase, slower while signing up, and never in a hidden tab.
    useEffect(() => {
        if (done) return;

        const only = preparing ? ['conflict', 'roster'] : ['conflict', 'roster', 'odds', 'contributors'];
        const tick = () => {
            if (document.visibilityState === 'visible') router.reload({ only });
        };

        const id = setInterval(tick, preparing ? 8000 : 5000);
        return () => clearInterval(id);
    }, [done, preparing]);

    const aPct = odds ? Math.round(odds.attacker) : 50;

    return (
        <ScopedLayout
            scope={scope}
            title="Conflict"
            scene={{ place: 'conflicts', npc: { name: 'Cmdr. Reyes', icon: '🎖️' }, line: 'Sign up, get on the roster, and may the best crew win.' }}
        >
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href={scope === 'all' ? '/conflicts?scope=all' : '/conflicts'} className="text-sm text-slate-400 hover:text-amber-400">
                    ← All conflicts
                </Link>

                <div className={card}>
                    <p className="text-xs text-slate-400">War for {conflict.district}</p>
                    <h1 className="mt-1 text-2xl font-bold">
                        {conflict.attacker.name} <span className="text-slate-500">vs</span> {conflict.defender.name}
                    </h1>
                    <p className="mt-2 text-sm text-slate-300">
                        {PHASE[conflict.phase]}
                        {!done && left > 0 && <span className="ml-2 font-mono font-bold text-amber-400">{formatLeft(left)}</span>}
                    </p>

                    {!done && (
                        <div className="mt-4">
                            <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">Win chance</p>
                            {odds ? (
                                <>
                                    <div className="flex items-end justify-between">
                                        <div>
                                            <p className="text-sm font-semibold text-red-300">{conflict.attacker.name}</p>
                                            <p className="font-mono text-3xl font-bold">{odds.attacker}%</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-semibold text-sky-300">{conflict.defender.name}</p>
                                            <p className="font-mono text-3xl font-bold">{odds.defender}%</p>
                                        </div>
                                    </div>
                                    <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-sky-500/70">
                                        <div className="bg-red-500 transition-all" style={{ width: `${aPct}%` }} />
                                    </div>
                                </>
                            ) : (
                                <p className="text-sm text-slate-500">
                                    {preparing ? 'Odds are revealed when the war starts and rosters are locked.' : 'Nobody is on the field.'}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {!done && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">How winning works</h2>
                        <p className="mt-1 text-sm text-slate-400">
                            Members of both factions sign up during preparation, and each leader picks the final roster. When the war starts, every
                            fighter's stats are locked into <strong className="text-slate-200">war power</strong>. Total power sets the odds (always
                            between 5% and 95%), then one roll at the end decides the winner. The underdog can win. Winners take plunder and influence.
                        </p>
                    </div>
                )}

                <RosterCard conflictId={conflict.id} phase={conflict.phase} roster={roster} />

                {done && s && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">
                            {s.outcome === 'stalemate' ? 'Stalemate: nobody showed up' : `${conflict.winner_name} won`}
                            {s.upset && <span className="ml-2 rounded bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950">Upset victory!</span>}
                        </h2>
                        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                            <div>
                                <p className="font-semibold text-red-300">{conflict.attacker.name}</p>
                                <p className="font-mono">{s.attacker_roster} fighters · {s.attacker_power} power</p>
                                {s.attacker_chance != null && <p className="text-xs text-slate-500">{s.attacker_chance}% chance</p>}
                            </div>
                            <div className="text-right">
                                <p className="font-semibold text-sky-300">{conflict.defender.name}</p>
                                <p className="font-mono">{s.defender_roster} fighters · {s.defender_power} power</p>
                                {s.attacker_chance != null && <p className="text-xs text-slate-500">{Math.round((100 - s.attacker_chance) * 10) / 10}% chance</p>}
                            </div>
                        </div>
                        {s.outcome !== 'stalemate' && (
                            <ul className="mt-3 space-y-1 text-sm text-slate-300">
                                <li>Influence: winner +{s.influence_gain}, loser −{s.influence_loss}</li>
                                {s.stake > 0 && <li>Stake: {formatMoney(s.stake)}</li>}
                                {s.prize.plunder > 0 && (
                                    <li>
                                        Plunder {formatMoney(s.prize.plunder)}: faction {formatMoney(s.prize.faction)}, leader {formatMoney(s.prize.leader)}, fighters{' '}
                                        {formatMoney(s.prize.members)}
                                    </li>
                                )}
                                {s.top_character && <li>Top fighter: {s.top_character} ({s.top_power} power)</li>}
                            </ul>
                        )}
                    </div>
                )}

                {done && contributors.length > 0 && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Fighters</h2>
                        <ul className="mt-2 divide-y divide-slate-800 text-sm">
                            {contributors.map((c) => (
                                <li key={c.character_name} className="flex items-center justify-between gap-3 py-2">
                                    <span>
                                        {c.character_name}
                                        {c.is_me && <span className="ml-2 text-xs text-amber-400">(you)</span>}
                                        <span className="ml-2 text-xs text-slate-500">{c.faction_name}</span>
                                    </span>
                                    <span className="font-mono text-amber-400">{c.points}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </ScopedLayout>
    );
}