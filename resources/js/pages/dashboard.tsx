import { Link } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { Character, Wallet } from '@/types/game';

type Props = {
    character: Character;
    wallet: Wallet;
    faction: { slug: string; name: string; rank: string | null } | null;
    wars: { id: number; attacker: string; defender: string; district: string; phase: string }[];
    job: { name: string; wage: number; location: string | null } | null;
    businesses: { slug: string; name: string; type_label: string }[];
};

export default function Dashboard({ character, wallet, faction, wars, job, businesses }: Props) {
    const energyPercent = Math.round((character.energy / character.max_energy) * 100);
    const stats = Object.entries(character.stats ?? {});

    return (
        <GameLayout title="Dashboard">
            <div className="grid gap-6 md:grid-cols-2">
                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h1 className="text-xl font-semibold">{character.name}</h1>
                    <p className="mt-1 text-sm text-slate-400">
                        {character.district?.name}, {character.city?.name}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
                        Status: {character.status}
                    </p>

                    <div className="mt-6">
                        <div className="flex justify-between text-sm">
                            <span className="font-medium">Energy</span>
                            <span className="text-slate-400">
                                {character.energy} / {character.max_energy}
                            </span>
                        </div>
                        <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-800">
                            <div
                                className="h-full rounded-full bg-amber-500"
                                style={{ width: `${energyPercent}%` }}
                            />
                        </div>
                    </div>
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Wallet</h2>
                    <p className="mt-2 font-mono text-3xl text-amber-400">{formatMoney(wallet.available)}</p>
                    {wallet.reserved > 0 && (
                        <p className="mt-1 text-xs text-slate-500">{formatMoney(wallet.reserved)} reserved</p>
                    )}
                    <Link href="/wallet" className="mt-4 inline-block text-sm text-amber-400 hover:underline">
                        View transactions
                    </Link>
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Faction</h2>
                    {faction ? (
                        <>
                            <p className="mt-2 text-lg font-semibold">{faction.name}</p>
                            {faction.rank && <p className="text-xs text-slate-500">{faction.rank}</p>}
                            <Link href={`/factions/${faction.slug}`} className="mt-4 inline-block text-sm text-amber-400 hover:underline">
                                Open faction
                            </Link>
                        </>
                    ) : (
                        <>
                            <p className="mt-2 text-sm text-slate-400">You are not in a faction.</p>
                            <Link href="/factions?scope=all" className="mt-4 inline-block text-sm text-amber-400 hover:underline">
                                Find one to join
                            </Link>
                        </>
                    )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">My wars</h2>
                    {wars.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-400">Your faction is not at war.</p>
                    ) : (
                        <ul className="mt-2 space-y-2 text-sm">
                            {wars.map((w) => (
                                <li key={w.id}>
                                    <Link href={`/conflicts/${w.id}`} className="text-amber-400 hover:underline">
                                        {w.attacker} vs {w.defender}
                                    </Link>
                                    <span className="text-xs text-slate-500"> · {w.district} · {w.phase}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Job</h2>
                    {job ? (
                        <>
                            <p className="mt-2 text-lg font-semibold">{job.name}</p>
                            <p className="text-xs text-slate-500">
                                {formatMoney(job.wage)} per shift{job.location && ` · ${job.location}`}
                            </p>
                            <Link href="/activities" className="mt-4 inline-block text-sm text-amber-400 hover:underline">
                                Start a shift
                            </Link>
                        </>
                    ) : (
                        <>
                            <p className="mt-2 text-sm text-slate-400">You are unemployed.</p>
                            <Link href="/jobs" className="mt-4 inline-block text-sm text-amber-400 hover:underline">
                                Find a job
                            </Link>
                        </>
                    )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Businesses</h2>
                    {businesses.length === 0 ? (
                        <>
                            <p className="mt-2 text-sm text-slate-400">You do not own a business.</p>
                            <Link href="/businesses" className="mt-4 inline-block text-sm text-amber-400 hover:underline">
                                Start one
                            </Link>
                        </>
                    ) : (
                        <ul className="mt-2 space-y-2 text-sm">
                            {businesses.map((b) => (
                                <li key={b.slug}>
                                    <Link href={`/businesses/${b.slug}`} className="text-amber-400 hover:underline">
                                        {b.name}
                                    </Link>
                                    <span className="text-xs text-slate-500"> · {b.type_label}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 md:col-span-2">
                    <h2 className="text-lg font-semibold">Stats</h2>
                    <dl className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-5">
                        {stats.map(([key, value]) => (
                            <div key={key} className="rounded-md bg-slate-950 px-3 py-2 text-sm">
                                <dt className="capitalize text-slate-400">{key}</dt>
                                <dd className="font-mono text-lg text-amber-400">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            </div>
        </GameLayout>
    );
}