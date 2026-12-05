import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import ArmyCard from '@/components/conflict/army-card';
import Breakdown from '@/components/conflict/breakdown';
import FeedCard from '@/components/conflict/feed-card';
import { card, formatLeft } from '@/components/conflict/shared';
import ScopedLayout from '@/layouts/scoped-layout';
import type { ConflictArmy, ConflictContributor, ConflictDetail, ConflictFeedItem, ConflictMe } from '@/types/game';


type Props = {
    conflict: ConflictDetail;
    me: ConflictMe;
    army: ConflictArmy;
    contributors: ConflictContributor[];
    feed: ConflictFeedItem[];
};

const PHASE: Record<ConflictDetail['phase'], string> = {
    preparation: 'Preparation: fighting has not started',
    active: 'Fighting',
    ending: 'Counting the results...',
    resolved: 'Finished',
};

export default function ConflictShow({ conflict, me, army, contributors, feed }: Props) {
    const [left, setLeft] = useState(conflict.seconds_left);
    const [busy, setBusy] = useState(false);
    const done = conflict.phase === 'resolved';
    const scope = usePage().url.includes('scope=all') ? 'all' : 'mine';

    // Reset the clock whenever the server sends new numbers.
    useEffect(() => {
        setLeft(conflict.seconds_left);
    }, [conflict.seconds_left, conflict.phase]);

    useEffect(() => {
        if (done) return;
        const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => clearInterval(id);
    }, [done]);

    // Refresh scores, troops and phase while the conflict is still going (faster during the fight).
    useEffect(() => {
        if (done) return;
        const id = setInterval(
            () => router.reload({ only: ['conflict', 'me', 'army', 'contributors', 'feed'] }),
            conflict.phase === 'active' ? 3000 : 8000,
        );
        return () => clearInterval(id);
    }, [done, conflict.phase]);

    // Troops decide the war: the bar and the big numbers are troops. After the war, show how many were left standing.
    const s = conflict.summary;
    const aTroops = done && s ? s.attacker_troops_left : conflict.attacker.troops;
    const dTroops = done && s ? s.defender_troops_left : conflict.defender.troops;
    const pct = aTroops + dTroops === 0 ? 50 : Math.round((aTroops / (aTroops + dTroops)) * 100);

    function fight() {
        router.post(`/conflicts/${conflict.id}/fight`, {}, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
        });
    }

    return (
        <ScopedLayout
            scope={scope}
            title="Conflict"
            scene={{ place: 'conflicts', npc: { name: 'Cmdr. Reyes', icon: '🎖️' }, line: 'Troops decide the war. Hold the line.' }}
        >
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href={scope === 'all' ? '/conflicts?scope=all' : '/conflicts'} className="text-sm text-slate-400 hover:text-amber-400">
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
                        <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">{done ? 'Troops left standing' : 'Troops on the ground'}</p>
                        <div className="flex items-end justify-between">
                            <div>
                                <p className="text-sm font-semibold text-red-300">{conflict.attacker.name}</p>
                                <p className="font-mono text-3xl font-bold">🪖 {aTroops}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-sm font-semibold text-sky-300">{conflict.defender.name}</p>
                                <p className="font-mono text-3xl font-bold">{dTroops} 🪖</p>
                            </div>
                        </div>
                        <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-sky-500/70">
                            <div className="bg-red-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="mt-2 flex justify-between text-xs text-slate-500">
                            <span>⚔ {conflict.attacker.score} fight pts</span>
                            <span>fight points only break ties</span>
                            <span>{conflict.defender.score} fight pts ⚔</span>
                        </p>
                    </div>
                </div>

                <div className={card}>
                    <h2 className="text-lg font-semibold">Battlefield</h2>
                    <p className="mt-1 text-sm text-slate-400">
                        {done ? 'Replay how it ended.' : conflict.phase === 'active' ? 'The fight is on right now.' : 'Watch the armies gather.'}
                    </p>
                    <Link
                        href={`/conflicts/${conflict.id}/battle${scope === 'all' ? '?scope=all' : ''}`}
                        className="mt-3 inline-block rounded-md bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110"
                    >
                        🎥 Watch battle
                    </Link>
                </div>

                {!done && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">How winning works</h2>
                        <p className="mt-1 text-sm text-slate-400">
                            <strong className="text-slate-200">Troops decide the war.</strong> Troops on both sides fight on the battlefield every few
                            seconds, and the dots that die are gone for good. If one side is wiped out, the other wins at once. When the timer ends, the
                            side with <strong className="text-slate-200">more troops left</strong> wins (fight points break a tie, then the defender).
                            Your Fight button kills enemy troops, so use it to turn the tide. Winners gain influence, losers lose some.
                        </p>
                    </div>
                )}

                {me.side && !done && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Your fight</h2>
                        <p className="mt-1 text-sm text-slate-400">
                            You are on the {me.side === 'attacker' ? conflict.attacker.name : conflict.defender.name} side.
                            {me.actions > 0 && ` You have earned ${me.points} points in ${me.actions} actions.`}
                        </p>
                                                {me.hp != null && me.max_hp != null && (
                            <div className="mt-3">
                                <div className="flex justify-between text-xs text-slate-400">
                                    <span>❤️ HP</span>
                                    <span className="font-mono">
                                        {me.hp} / {me.max_hp}
                                    </span>
                                </div>
                                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                                    <div
                                        className={`h-full transition-all ${
                                            me.hp / me.max_hp > 0.5 ? 'bg-emerald-500' : me.hp / me.max_hp > 0.25 ? 'bg-amber-400' : 'bg-red-500'
                                        }`}
                                        style={{ width: `${Math.round((me.hp / me.max_hp) * 100)}%` }}
                                    />
                                </div>
                            </div>
                        )}
                        {me.down && (
                            <p className="mt-2 text-sm font-semibold text-red-400">💀 You are knocked out and can only watch for the rest of this war.</p>
                        )}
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
                        {!me.can_fight && conflict.phase === 'active' && !me.down && (
                            <p className="mt-2 text-xs text-slate-500">You joined after this conflict was declared, so you can only watch.</p>
                        )}
                    </div>
                )}

                {me.side && !done && <ArmyCard conflict={conflict} me={me} army={army} />}

                {done && <Breakdown conflict={conflict} />}

                <FeedCard conflict={conflict} feed={feed} />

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
        </ScopedLayout>
    );
}