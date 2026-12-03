import { Link } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { BusinessSummary } from '@/types/game';

type Props = {
    businesses: BusinessSummary[];
    can_found: boolean;
    founding_cost: number;
};

export default function BusinessesIndex({ businesses, can_found, founding_cost }: Props) {
    return (
        <GameLayout title="Businesses">
            <div className="mx-auto max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-xl font-semibold">Your businesses</h1>
                    {can_found && (
                        <Link
                            href="/businesses/create"
                            className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                        >
                            Start one ({formatMoney(founding_cost)})
                        </Link>
                    )}
                </div>

                {businesses.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
                        You do not own a business yet. Start a foundry or a workshop, stock it with materials, and let it produce goods
                        while you are away.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {businesses.map((b) => (
                            <li key={b.slug}>
                                <Link
                                    href={`/businesses/${b.slug}`}
                                    className="block rounded-xl border border-slate-800 bg-slate-900 p-4 hover:border-amber-400"
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="font-semibold">{b.name}</span>
                                        <span className="text-xs text-slate-400">{b.type_label}</span>
                                    </div>
                                    {b.location_name && <p className="mt-1 text-xs text-slate-500">📍 {b.location_name}</p>}
                                    {b.description && <p className="mt-1 text-sm text-slate-400">{b.description}</p>}
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </GameLayout>
    );
}