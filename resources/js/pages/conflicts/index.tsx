import { Link } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { router } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { ConflictDistrict, ConflictFaction, ConflictRow } from '@/types/game';

type Props = {
    open: ConflictRow[];
    recent: ConflictRow[];
    districts: ConflictDistrict[];
    targets: ConflictFaction[];
    my_faction: { slug: string; name: string; is_leader: boolean } | null;
    can_declare: boolean;
    blocked_reason: string | null;
    declare_cost: number;
    scope: 'mine' | 'all';
};

const card = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
const field = 'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';

const PHASE: Record<ConflictRow['phase'], string> = {
    preparation: 'Preparing',
    active: 'Fighting',
    ending: 'Ending...',
    resolved: 'Finished',
};

function formatLeft(total: number): string {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function ConflictCard({ c }: { c: ConflictRow }) {
    return (
        <li>
            <Link href={`/conflicts/${c.id}`} className="block rounded-xl border border-slate-800 bg-slate-900 p-4 hover:border-amber-400">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                        {c.attacker.name} <span className="text-slate-500">vs</span> {c.defender.name}
                    </span>
                    <span className="text-xs text-slate-400">
                        {c.district} · {PHASE[c.phase]}
                        {c.phase !== 'resolved' && c.seconds_left > 0 && ` · ${formatLeft(c.seconds_left)}`}
                    </span>
                </div>
                <p className="mt-1 font-mono text-sm text-amber-400">
                    {c.attacker_score} – {c.defender_score}
                </p>
                {c.phase === 'resolved' && (
                    <p className="mt-1 text-xs text-slate-400">{c.winner_name ? `Winner: ${c.winner_name}` : 'Stalemate: nobody fought.'}</p>
                )}
            </Link>
        </li>
    );
}



function DeclareForm({ targets, districts, cost }: { targets: ConflictFaction[]; districts: ConflictDistrict[]; cost: number }) {
    // One key per page visit, so a double-click can never declare twice.
    const [key] = useState(() => crypto.randomUUID());
    const [target, setTarget] = useState(targets[0]?.slug ?? '');
    const [district, setDistrict] = useState(districts[0]?.slug ?? '');
    const [busy, setBusy] = useState(false);

    function submit(e: FormEvent) {
        e.preventDefault();
        if (!target || !district) return;
        if (!confirm(`Declare war? This burns ${formatMoney(cost)} from your faction treasury.`)) return;
        router.post(
            '/conflicts',
            { target, district },
            { headers: { 'Idempotency-Key': key }, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
        );
    }

    if (targets.length === 0) return <p className="text-sm text-slate-400">There are no other factions to fight yet.</p>;

    return (
        <form onSubmit={submit} className="space-y-3">
            <div>
                <label htmlFor="target" className="block text-sm font-medium">
                    Target faction
                </label>
                <select id="target" value={target} onChange={(e) => setTarget(e.target.value)} className={field}>
                    {targets.map((t) => (
                        <option key={t.slug} value={t.slug}>
                            {t.name}
                        </option>
                    ))}
                </select>
            </div>
            <div>
                <label htmlFor="district" className="block text-sm font-medium">
                    District
                </label>
                <select id="district" value={district} onChange={(e) => setDistrict(e.target.value)} className={field}>
                    {districts.map((d) => (
                        <option key={d.slug} value={d.slug}>
                            {d.name}
                        </option>
                    ))}
                </select>
            </div>
            <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-50"
            >
                {busy ? 'Declaring...' : `Declare war (${formatMoney(cost)})`}
            </button>
        </form>
    );
}

export default function ConflictsIndex({ scope, open, recent, districts, targets, my_faction, can_declare, blocked_reason, declare_cost }: Props) {
    return (
        <GameLayout title="Conflicts">
            <div className="mx-auto max-w-3xl space-y-4">
                <h1 className="text-xl font-semibold">{scope === 'all' ? 'The city is quiet. For now.' : 'Your faction is not at war.'}</h1>

                {scope === 'mine' && (
                    <div className={card}>
                        <h2 className="text-lg font-semibold">Declare a conflict</h2>
                        {my_faction && <p className="mt-1 text-xs text-slate-500">Your faction: {my_faction.name}</p>}
                        <div className="mt-3">
                            {can_declare ? (
                                <DeclareForm targets={targets} districts={districts} cost={declare_cost} />
                            ) : (
                                <p className="text-sm text-slate-400">{blocked_reason}</p>
                            )}
                        </div>
                        <p className="mt-3 text-xs text-slate-500">
                            Declaring burns {formatMoney(declare_cost)} from the faction treasury. Only members who joined before the declaration
                            can fight.
                        </p>
                    </div>
                )}

                <div>
                    <h2 className="mb-2 text-lg font-semibold">Open conflicts</h2>
                    {open.length === 0 ? (
                        <p className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400">The city is quiet. For now.</p>
                    ) : (
                        <ul className="space-y-3">
                            {open.map((c) => (
                                <ConflictCard key={c.id} c={c} />
                            ))}
                        </ul>
                    )}
                </div>

                <div className={card}>
                    <h2 className="text-lg font-semibold">District influence</h2>
                    <ul className="mt-3 divide-y divide-slate-800 text-sm">
                        {districts.map((d) => (
                            <li key={d.slug} className="py-2">
                                <p className="font-medium">{d.name}</p>
                                {d.leaders.length === 0 ? (
                                    <p className="text-xs text-slate-500">Nobody has any influence here.</p>
                                ) : (
                                    <p className="text-xs text-slate-400">
                                        {d.leaders.map((l) => `${l.faction_name} (${l.points})`).join(' · ')}
                                    </p>
                                )}
                                {d.pays ? (
                                    <p className="mt-0.5 text-xs text-amber-400">
                                        💰 Pays {d.pays.faction_name} {formatMoney(d.pays.amount)}/hour
                                    </p>
                                ) : (
                                    d.leaders.length > 0 && <p className="mt-0.5 text-xs text-slate-500">Tied at the top, so it pays nobody.</p>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>

                {recent.length > 0 && (
                    <div>
                        <h2 className="mb-2 text-lg font-semibold">History</h2>
                        <ul className="space-y-3">
                            {recent.map((c) => (
                                <ConflictCard key={c.id} c={c} />
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </GameLayout>
    );
}