import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';

type Player = {
    id: number;
    email: string;
    is_admin: boolean;
    joined_at: string | null;
    character: {
        name: string;
        status: string;
        energy: number;
        district: string | null;
        home: string | null;
    } | null;
};

type Props = {
    players: Player[];
    total: number;
    search: string;
    prev: string | null;
    next: string | null;
};

const STATUS_STYLE: Record<string, string> = {
    active: 'bg-emerald-500/15 text-emerald-300',
    jailed: 'bg-red-500/15 text-red-300',
};

export default function AdminPlayers({ players, total, search, prev, next }: Props) {
    const [q, setQ] = useState(search);

    function submit(e: FormEvent) {
        e.preventDefault();
        router.get('/admin/players', { search: q }, { preserveState: true, replace: true });
    }

    return (
        <GameLayout title="Players">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">Players</h1>
                        <p className="mt-1 text-sm text-slate-400">{total} accounts</p>
                    </div>

                    <form onSubmit={submit} className="flex gap-2">
                        <input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search name or email"
                            className="w-64 rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400"
                        />
                        <button className="rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950">Search</button>
                    </form>
                </div>

                <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="text-xs uppercase tracking-wide text-slate-500">
                            <tr>
                                <th className="py-2 pr-4">Character</th>
                                <th className="py-2 pr-4">Account</th>
                                <th className="py-2 pr-4">Status</th>
                                <th className="py-2 pr-4">Energy</th>
                                <th className="py-2 pr-4">District</th>
                                <th className="py-2 pr-4">Home</th>
                                <th className="py-2">Joined</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {players.map((p) => (
                                <tr key={p.id}>
                                    <td className="py-2 pr-4 font-medium">
                                        {p.character?.name ?? <span className="text-slate-500">no character</span>}
                                        {p.is_admin && <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">ADMIN</span>}
                                    </td>
                                    <td className="py-2 pr-4 text-slate-400">{p.email}</td>
                                    <td className="py-2 pr-4">
                                        {p.character && (
                                            <span className={`rounded px-2 py-0.5 text-xs ${STATUS_STYLE[p.character.status] ?? 'bg-slate-700/40 text-slate-300'}`}>
                                                {p.character.status}
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-2 pr-4 font-mono">{p.character?.energy ?? '-'}</td>
                                    <td className="py-2 pr-4 text-slate-400">{p.character?.district ?? '-'}</td>
                                    <td className="py-2 pr-4 text-slate-400">{p.character?.home ?? '-'}</td>
                                    <td className="py-2 text-slate-500">{p.joined_at ? new Date(p.joined_at).toLocaleDateString() : '-'}</td>
                                </tr>
                            ))}
                            {players.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="py-6 text-center text-slate-500">
                                        No players found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="mt-4 flex justify-between text-sm">
                    {prev ? <Link href={prev} className="text-amber-400">← Previous</Link> : <span />}
                    {next ? <Link href={next} className="text-amber-400">Next →</Link> : <span />}
                </div>
            </div>
        </GameLayout>
    );
}