import { Link } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { Character, Wallet } from '@/types/game';

type Props = {
    character: Character;
    wallet: Wallet;
};

export default function Dashboard({ character, wallet }: Props) {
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