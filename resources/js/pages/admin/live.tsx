import { Link, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';

type Counters = { online: number; working: number; training: number; jailed: number; total: number };
type Online = {
    id: number;
    name: string;
    status: string;
    energy: number;
    district: string | null;
    last_seen_at: string | null;
    activity: string | null;
    activity_due_at: string | null;
};
type FeedItem = { key: string; kind: 'money' | 'activity' | 'war' | 'crime'; label: string; amount: number | null; at: string };

type Props = { counters: Counters; online: Online[]; feed: FeedItem[] };

const KIND_ICON = { money: '💰', activity: '🛠️', war: '⚔️', crime: '🚔' } as const;

function ago(iso: string | null, now: number): string {
    if (!iso) return '-';
    const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
    if (s < 60) return `${s}s ago`;
    const m = Math.floor(s / 60);
    return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`;
}

function left(iso: string | null, now: number): string {
    if (!iso) return '';
    const s = Math.max(0, Math.round((new Date(iso).getTime() - now) / 1000));
    return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
}

function Stat({ icon, value, label }: { icon: string; value: number | string; label: string }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3">
            <p className="text-xl">{icon}</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-400">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
        </div>
    );
}

export default function AdminLive({ counters, online, feed }: Props) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const id = setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            router.reload({ only: ['counters', 'online', 'feed'] });
        }, 5000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);

    return (
        <GameLayout title="Live players">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold">
                        <span className="size-2.5 animate-pulse rounded-full bg-emerald-400" /> Live players
                    </h1>
                    <p className="text-sm text-slate-400">Updates every 5 seconds. "Online" means seen in the last 5 minutes.</p>
                </div>
                <Link href="/admin" className="text-sm text-amber-400 hover:underline">
                    ← Back to admin
                </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Stat icon="🟢" value={counters.online} label="Online now" />
                <Stat icon="💼" value={counters.working} label="Working" />
                <Stat icon="🏋️" value={counters.training} label="Training" />
                <Stat icon="⛓️" value={counters.jailed} label="Jailed" />
                <Stat icon="👥" value={counters.total} label="Total characters" />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
                <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80">
                    <h2 className="border-b border-white/10 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-slate-300">Online</h2>
                    {online.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-slate-500">Nobody is online right now.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-4 py-2">Player</th>
                                        <th className="px-4 py-2">District</th>
                                        <th className="px-4 py-2">Doing</th>
                                        <th className="px-4 py-2">Energy</th>
                                        <th className="px-4 py-2">Seen</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {online.map((p) => (
                                        <tr key={p.id}>
                                            <td className="px-4 py-2 font-semibold">
                                                {p.name}
                                                {p.status !== 'active' && (
                                                    <span className="ml-2 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-300">{p.status}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2 text-slate-400">{p.district ?? '-'}</td>
                                            <td className="px-4 py-2">
                                                {p.activity ? (
                                                    <span className="capitalize">
                                                        {p.activity}
                                                        <span className="ml-2 font-mono text-xs text-amber-400">{left(p.activity_due_at, now)}</span>
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-500">Idle</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-2 font-mono text-amber-300">{p.energy}</td>
                                            <td className="px-4 py-2 text-slate-400">{ago(p.last_seen_at, now)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80">
                    <h2 className="border-b border-white/10 px-4 py-3 text-sm font-semibold uppercase tracking-wider text-slate-300">Live feed</h2>
                    {feed.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-slate-500">Nothing yet.</p>
                    ) : (
                        <ul className="divide-y divide-white/5">
                            {feed.map((f) => (
                                <li key={f.key} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                                    <span>{KIND_ICON[f.kind]}</span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate capitalize">
                                            {f.label}
                                            {f.amount !== null && <span className="ml-2 font-mono text-emerald-300">{formatMoney(f.amount)}</span>}
                                        </p>
                                        <p className="text-xs text-slate-500">{ago(f.at, now)}</p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </GameLayout>
    );
}