import { Link } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { FactionMine, FactionSummary } from '@/types/game';
import ScopedLayout from '@/layouts/scoped-layout';

type Props = {
    scope: 'mine' | 'all';
    factions: FactionSummary[];
    mine: FactionMine | null;
    founding_cost: number;
};

export default function FactionsIndex({ scope, factions, mine, founding_cost }: Props) {
    return (
        <ScopedLayout scope={scope} title="Factions">
            <div className="mx-auto max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-xl font-semibold">{scope === 'all' ? 'All factions' : 'My faction'}</h1>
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
                                        className="block rounded-xl border border-slate-800 bg-slate-900 p-4 hover:border-amber-400"
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="font-semibold">{f.name}</span>
                                            <span className="text-xs text-slate-400">
                                                {f.type_label} · {f.members} {f.members === 1 ? 'member' : 'members'}
                                            </span>
                                        </div>
                                        {f.description && <p className="mt-1 text-sm text-slate-400">{f.description}</p>}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ))}
            </div>
        </ScopedLayout>
    );
}