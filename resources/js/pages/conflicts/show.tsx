import { Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatMoney } from '@/lib/format';
import type { ConflictArmy, ConflictContributor, ConflictDetail, ConflictFeedItem, ConflictMe } from '@/types/game';
import BattleArena from '@/components/battle-arena';
import ScopedLayout from '@/layouts/scoped-layout';

type Props = {
    conflict: ConflictDetail;
    me: ConflictMe;
    army: ConflictArmy;
    contributors: ConflictContributor[];
    feed: ConflictFeedItem[];
};

const card = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
const field = 'mt-1 w-28 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';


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

function ArmyCard({ conflict, me, army }: { conflict: ConflictDetail; me: ConflictMe; army: ConflictArmy }) {
    const [sendCount, setSendCount] = useState(Math.min(10, army.reserve) || 1);
    const [recruitCount, setRecruitCount] = useState(10);
    // One key per attempt: a double-click can't recruit twice, and a success gives the next attempt a new key.
    const [key, setKey] = useState(() => crypto.randomUUID());
    const [busy, setBusy] = useState(false);

    function send(e: FormEvent) {
        e.preventDefault();
        router.post(
            `/conflicts/${conflict.id}/troops`,
            { troops: sendCount },
            { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
        );
    }

    function recall() {
        if (!confirm('Call back all your troops that are still on the road?')) return;
        router.post(`/conflicts/${conflict.id}/recall`, {}, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    }

    function recruit(e: FormEvent) {
        e.preventDefault();
        router.post(
            '/army/recruit',
            { count: recruitCount },
            {
                preserveScroll: true,
                headers: { 'Idempotency-Key': key },
                onStart: () => setBusy(true),
                onSuccess: () => setKey(crypto.randomUUID()),
                onFinish: () => setBusy(false),
            },
        );
    }

    const mySide = me.side;

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">Your army</h2>
            <p className="mt-1 text-sm text-slate-400">
                Reserve: <span className="font-mono font-bold text-amber-400">{army.reserve}</span> troops. Troops you send take{' '}
                {formatLeft(army.travel_seconds)} to arrive. Survivors come home when the conflict ends.
            </p>

            {army.can_send && army.marching.some((m) => m.side === mySide) && (
                <button
                    type="button"
                    onClick={recall}
                    disabled={busy}
                    className="mt-3 rounded-md border border-amber-400/50 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/10 disabled:opacity-40"
                >
                    ↩ Recall marching troops
                </button>
            )}

            {army.can_send && (
                <form onSubmit={send} className="mt-4 flex flex-wrap items-end gap-3">
                    <div>
                        <label htmlFor="send" className="block text-sm font-medium">
                            Send troops
                        </label>
                        <input
                            id="send"
                            type="number"
                            min={1}
                            max={Math.max(1, army.reserve)}
                            value={sendCount}
                            onChange={(e) => setSendCount(Math.max(1, Number(e.target.value) || 1))}
                            className={field}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy || army.reserve < sendCount}
                        className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-40"
                    >
                        🪖 Send to {conflict.district}
                    </button>
                    {army.reserve < sendCount && <p className="text-xs text-slate-500">Not enough troops in reserve.</p>}
                </form>
            )}

            {army.can_recruit && (
                <form onSubmit={recruit} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-800 pt-4">
                    <div>
                        <label htmlFor="recruit" className="block text-sm font-medium">
                            Recruit troops
                        </label>
                        <input
                            id="recruit"
                            type="number"
                            min={1}
                            max={army.max_recruit}
                            value={recruitCount}
                            onChange={(e) => setRecruitCount(Math.min(army.max_recruit, Math.max(1, Number(e.target.value) || 1)))}
                            className={field}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy}
                        className="rounded-md bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40"
                    >
                        Recruit ({formatMoney(recruitCount * army.troop_cost)})
                    </button>
                    <p className="w-full text-xs text-slate-500">
                        {formatMoney(army.troop_cost)} per troop, paid from the faction treasury. Up to {army.max_recruit} at a time.
                    </p>
                </form>
            )}

            {!army.can_send && !army.can_recruit && (
                <p className="mt-3 text-xs text-slate-500">Only officers and leaders can send troops. Only leaders can recruit them.</p>
            )}
        </div>
    );
}

function FeedCard({ conflict, feed }: { conflict: ConflictDetail; feed: ConflictFeedItem[] }) {
    const nameOf = (side: 'attacker' | 'defender') => (side === 'attacker' ? conflict.attacker.name : conflict.defender.name);
    const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">Battle feed</h2>
            {feed.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Nothing has happened yet.</p>
            ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                    {feed.map((e) => (
                        <li key={e.id} className="flex items-start justify-between gap-3">
                            {e.kind === 'fight' && e.side ? (
                                <span className={e.side === 'attacker' ? 'text-red-300' : 'text-sky-300'}>
                                    ⚔ {e.character_name ?? 'Someone'} ({nameOf(e.side)}) hit the enemy
                                    {e.attacker_lost + e.defender_lost > 0 ? ` and took out ${e.attacker_lost + e.defender_lost} 🪖` : ''}
                                </span>
                            ) : (
                                <span className="text-slate-300">
                                    💥 Clash:{' '}
                                    <span className="text-red-300">
                                        {conflict.attacker.name} lost {e.attacker_lost}
                                    </span>
                                    ,{' '}
                                    <span className="text-sky-300">
                                        {conflict.defender.name} lost {e.defender_lost}
                                    </span>
                                </span>
                            )}
                            <span className="shrink-0 font-mono text-xs text-slate-500">{time(e.created_at)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function Breakdown({ conflict }: { conflict: ConflictDetail }) {
    const s = conflict.summary;
    if (!s) return null;

    const rows = [
        {
            name: conflict.attacker.name,
            combat: s.attacker_combat,
            influence: Math.floor(s.attacker_influence / s.influence_divisor),
            rawInfluence: s.attacker_influence,
            troops: s.attacker_troops_left,
            sent: s.attacker_troops_sent,
            total: s.attacker_total,
            won: s.outcome === 'attacker_victory',
        },
        {
            name: conflict.defender.name,
            combat: s.defender_combat,
            influence: Math.floor(s.defender_influence / s.influence_divisor),
            rawInfluence: s.defender_influence,
            troops: s.defender_troops_left,
            sent: s.defender_troops_sent,
            total: s.defender_total,
            won: s.outcome === 'defender_victory',
        },
    ];

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">Result</h2>
            <p className="mt-1 text-sm">
                {s.outcome === 'stalemate'
                    ? 'Stalemate. Nobody fought and nobody sent troops, so nothing changed.'
                    : `${conflict.winner_name} won ${conflict.district}.`}
            </p>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {rows.map((r) => (
                    <div key={r.name} className={`rounded-lg border p-3 text-sm ${r.won ? 'border-amber-400 bg-amber-400/5' : 'border-slate-800 bg-slate-950'}`}>
                        <p className="font-semibold">
                            {r.name} {r.won && <span className="text-amber-400">· winner</span>}
                        </p>
                        <dl className="mt-2 space-y-1 font-mono text-xs">
                            <div className="flex justify-between gap-2">
                                <dt className="text-slate-400">Troops sent</dt>
                                <dd>{r.sent}</dd>
                            </div>
                            <div className="flex justify-between gap-2 border-t border-slate-800 pt-1 text-sm font-bold text-amber-400">
                                <dt>Troops left standing</dt>
                                <dd>{r.troops}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-slate-400">Fight points (tie-breaker)</dt>
                                <dd>{r.combat}</dd>
                            </div>
                        </dl>
                    </div>
                ))}
            </div>

            {s.influence_gain > 0 && (
                <p className="mt-3 text-xs text-slate-400">
                    Winner gains {s.influence_gain} influence here. Loser loses up to {s.influence_loss}. Surviving troops went back to their reserves.
                </p>
            )}
            {s.top_character && (
                <p className="mt-1 text-xs text-slate-400">
                    Top fighter: {s.top_character} · {s.participants} took part.
                </p>
            )}
        </div>
    );
}

export default function ConflictShow({ conflict, me, army, contributors, feed }: Props) {
    const [left, setLeft] = useState(conflict.seconds_left);
    const [busy, setBusy] = useState(false);
    const [punch, setPunch] = useState(0);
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
            onStart: () => {
                setBusy(true);
                setPunch((n) => n + 1);
            },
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
                        <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">
                            {done ? 'Troops left standing' : 'Troops on the ground'}
                        </p>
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
                <BattleArena conflict={conflict} feed={feed} active={conflict.phase === 'active'} mySide={me.side} punch={punch} />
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