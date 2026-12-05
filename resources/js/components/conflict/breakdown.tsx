import type { ConflictDetail } from '@/types/game';
import { card } from './shared';
import { formatMoney } from '@/lib/format';

export default function Breakdown({ conflict }: { conflict: ConflictDetail }) {
    const s = conflict.summary;
    if (!s) return null;

    const rows = [
        {
            name: conflict.attacker.name,
            combat: s.attacker_combat,
            troops: s.attacker_troops_left,
            sent: s.attacker_troops_sent,
            won: s.outcome === 'attacker_victory',
        },
        {
            name: conflict.defender.name,
            combat: s.defender_combat,
            troops: s.defender_troops_left,
            sent: s.defender_troops_sent,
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
            {s.prize && s.prize.plunder > 0 && (
                <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                    <p className="font-semibold text-emerald-300">War prize: {formatMoney(s.prize.plunder)} plundered</p>
                    <dl className="mt-2 space-y-1 font-mono">
                        <div className="flex justify-between gap-2">
                            <dt className="text-slate-400">Faction treasury</dt>
                            <dd>{formatMoney(s.prize.faction)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                            <dt className="text-slate-400">Leader</dt>
                            <dd>{formatMoney(s.prize.leader)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                            <dt className="text-slate-400">Fighters (by fight points)</dt>
                            <dd>{formatMoney(s.prize.members)}</dd>
                        </div>
                    </dl>
                </div>
            )}
            {s.top_character && (
                <p className="mt-1 text-xs text-slate-400">
                    Top fighter: {s.top_character} · {s.participants} took part.
                </p>
            )}
        </div>
    );
}