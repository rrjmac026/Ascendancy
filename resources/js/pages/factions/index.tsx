import { Link } from '@inertiajs/react';
import { formatMoney } from '@/lib/format';
import type { FactionMine, FactionSummary } from '@/types/game';
import ScopedLayout from '@/layouts/scoped-layout';

type Props = {
    scope: 'mine' | 'all';
    factions: FactionSummary[];
    mine: FactionMine | null;
    founding_cost: number;
};

const MEDAL: Record<number, string> = {
    1: 'border-amber-300 bg-amber-400 text-slate-950',
    2: 'border-slate-300 bg-slate-300 text-slate-950',
    3: 'border-orange-400 bg-orange-500 text-slate-950',
};

function Stat({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="rounded-lg bg-slate-950/60 px-3 py-2 text-center">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
            <p className="font-mono text-base font-bold text-amber-400">{value}</p>
        </div>
    );
}

export default function FactionsIndex({ scope, factions, mine, founding_cost }: Props) {
    return (
        <ScopedLayout scope={scope} title="Factions">
            <div className="mx-auto max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">{scope === 'all' ? 'Faction ranking' : 'My faction'}</h1>
                        {scope === 'all' && <p className="text-xs text-slate-500">Ranked by wins, then win rate, influence and members.</p>}
                    </div>
                    {!mine && (
                        <Link
                            href="/factions/create"
                            className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                        >
                            Found one ({formatMoney(founding_cost)})
                        </Link>
                    )}
                </div>

                {mine && (
                    <p className="rounded-xl border border-amber-400/40 bg-slate-900 p-4 text-sm">
                        {mine.status === 'pending' ? 'Your application is pending at ' : 'You are a member of '}
                        <Link href={`/factions/${mine.faction_slug}`} className="font-semibold text-amber-400 hover:underline">
                            {mine.faction_name}
                        </Link>
                        .
                    </p>
                )}

                {scope === 'mine' && !mine && (
                    <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
                        <p>You are not in a faction yet. Join one, or found your own.</p>
                        <Link href="/factions?scope=all" className="mt-3 inline-block font-semibold text-amber-400 hover:underline">
                            Browse factions →
                        </Link>
                    </div>
                )}

                {scope === 'all' &&
                    (factions.length === 0 ? (
                        <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
                            No factions exist yet. Be the first to found one.
                        </p>
                    ) : (
                        <ul className="space-y-3">
                            {factions.map((f) => (
                                <li key={f.slug}>
                                    <Link
                                        href={`/factions/${f.slug}`}
                                        className="flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 hover:border-amber-400"
                                    >
                                        <span
                                            className={`grid size-12 shrink-0 place-items-center rounded-full border-2 text-lg font-bold ${
                                                MEDAL[f.rank] ?? 'border-slate-700 bg-slate-800 text-slate-300'
                                            }`}
                                            aria-label={`Rank ${f.rank}`}
                                        >
                                            #{f.rank}
                                        </span>

                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                                <span className="truncate font-semibold">{f.name}</span>
                                                <span className="text-xs text-slate-400">{f.type_label}</span>
                                            </div>
                                            {f.description && <p className="mt-0.5 truncate text-sm text-slate-400">{f.description}</p>}

                                            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                                <Stat label="Wins" value={f.wins} />
                                                <Stat label="Win rate" value={f.win_rate === null ? '—' : `${f.win_rate}%`} />
                                                <Stat label="Influence" value={f.influence} />
                                                <Stat label="Members" value={f.members} />
                                            </div>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ))}
            </div>
        </ScopedLayout>
    );
}