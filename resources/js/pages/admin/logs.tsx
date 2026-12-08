import { Link, router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatDateTime } from '@/lib/format';

type Log = {
    id: number;
    event: string;
    description: string;
    ok: boolean;
    player: string | null;
    email: string | null;
    ip: string | null;
    details: Record<string, unknown> | null;
    created_at: string | null;
};

type Filters = { search: string; category: string; result: string; from: string; to: string };

type Props = {
    logs: Log[];
    filters: Filters;
    categories: Record<string, string>;
    prev: string | null;
    next: string | null;
};

const input = 'rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none';

const CATEGORY_STYLE: Record<string, string> = {
    auth: 'bg-sky-500/15 text-sky-300',
    life: 'bg-emerald-500/15 text-emerald-300',
    economy: 'bg-amber-500/15 text-amber-300',
    items: 'bg-slate-500/20 text-slate-300',
    faction: 'bg-fuchsia-500/15 text-fuchsia-300',
    business: 'bg-orange-500/15 text-orange-300',
    property: 'bg-teal-500/15 text-teal-300',
    war: 'bg-red-500/15 text-red-300',
    crime: 'bg-rose-500/15 text-rose-300',
    admin: 'bg-violet-500/15 text-violet-300',
};

export default function AdminLogs({ logs, filters, categories, prev, next }: Props) {
    const [f, setF] = useState<Filters>(filters);

    function apply(e?: FormEvent) {
        e?.preventDefault();
        router.get('/admin/logs', { ...f }, { preserveState: true, replace: true });
    }

    function clear() {
        const empty = { search: '', category: '', result: '', from: '', to: '' };
        setF(empty);
        router.get('/admin/logs', {}, { preserveState: true, replace: true });
    }

    return (
        <GameLayout title="Activity logs">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">Activity logs</h1>
                    <p className="text-sm text-slate-400">Logins, logouts and every player action. Old entries are deleted automatically.</p>
                </div>
                <Link href="/admin" className="text-sm text-amber-400 hover:underline">
                    ← Back to admin
                </Link>
            </div>

            <form onSubmit={apply} className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
                <input
                    value={f.search}
                    onChange={(e) => setF({ ...f, search: e.target.value })}
                    placeholder="🔍 Player, email, IP, text"
                    className={`${input} lg:col-span-2`}
                />
                <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} className={input}>
                    <option value="">All types</option>
                    {Object.entries(categories).map(([key, label]) => (
                        <option key={key} value={key}>
                            {label}
                        </option>
                    ))}
                </select>
                <select value={f.result} onChange={(e) => setF({ ...f, result: e.target.value })} className={input}>
                    <option value="">Any result</option>
                    <option value="ok">Succeeded</option>
                    <option value="failed">Failed</option>
                </select>
                <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} className={input} aria-label="From date" />
                <input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} className={input} aria-label="To date" />
                <div className="flex gap-2 sm:col-span-2 lg:col-span-6">
                    <button type="submit" className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400">
                        Filter
                    </button>
                    <button type="button" onClick={clear} className="rounded-lg border border-white/15 px-4 py-2 text-sm text-slate-300 hover:border-amber-400">
                        Clear
                    </button>
                </div>
            </form>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80">
                {logs.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-slate-500">No logs match.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-2">Time</th>
                                    <th className="px-4 py-2">Player</th>
                                    <th className="px-4 py-2">Event</th>
                                    <th className="px-4 py-2">What happened</th>
                                    <th className="px-4 py-2">IP</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {logs.map((l) => {
                                    const cat = l.event.split('.')[0];

                                    return (
                                        <tr key={l.id} className="align-top">
                                            <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-400">{l.created_at ? formatDateTime(l.created_at) : '-'}</td>
                                            <td className="px-4 py-2">
                                                <p className="font-semibold">{l.player ?? '-'}</p>
                                                {l.email && <p className="text-xs text-slate-500">{l.email}</p>}
                                            </td>
                                            <td className="px-4 py-2">
                                                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${CATEGORY_STYLE[cat] ?? 'bg-slate-700/40 text-slate-300'}`}>{l.event}</span>
                                            </td>
                                            <td className="px-4 py-2">
                                                <span className={l.ok ? '' : 'text-red-300'}>{l.ok ? '✓' : '✗'} {l.description}</span>
                                                {l.details && (
                                                    <details className="mt-1">
                                                        <summary className="cursor-pointer text-xs text-slate-500 hover:text-amber-400">details</summary>
                                                        <pre className="mt-1 max-w-md overflow-x-auto rounded bg-slate-950 p-2 text-xs text-slate-300">
                                                            {JSON.stringify(l.details, null, 2)}
                                                        </pre>
                                                    </details>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-slate-500">{l.ip ?? '-'}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="mt-4 flex justify-between text-sm">
                {prev ? (
                    <Link href={prev} className="text-amber-400 hover:underline">
                        ← Newer
                    </Link>
                ) : (
                    <span />
                )}
                {next && (
                    <Link href={next} className="text-amber-400 hover:underline">
                        Older →
                    </Link>
                )}
            </div>
        </GameLayout>
    );
}