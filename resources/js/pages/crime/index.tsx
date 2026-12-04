import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';

type Crime = { slug: string; name: string; stat: string; energy: number; chance: number; min: number; max: number; jail_minutes: number };
type Recent = { id: number; crime: string; success: boolean; payout: number; jail_minutes: number; created_at: string | null };
type Props = {
    status: string;
    energy: number;
    crimes: Crime[];
    jail: { crime: string; seconds_left: number; bail: number } | null;
    recent: Recent[];
};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function CrimeIndex({ status, energy, crimes, jail, recent }: Props) {
    const [busy, setBusy] = useState(false);
    const [left, setLeft] = useState(jail?.seconds_left ?? 0);

    useEffect(() => setLeft(jail?.seconds_left ?? 0), [jail?.seconds_left]);

    useEffect(() => {
        if (!jail) return;
        const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => clearInterval(t);
    }, [jail]);

    // Timer is up: the scheduler releases you within a minute, so check back.
    useEffect(() => {
        if (!jail || left > 0) return;
        const t = setInterval(() => router.reload(), 5000);
        return () => clearInterval(t);
    }, [jail, left]);

    const post = (url: string, data: Record<string, string>) =>
        router.post(url, data, {
            headers: idempotencyHeaders(newIdempotencyKey()),
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
        });

    const jailed = status === 'jailed';

    return (
        <GameLayout title="Crime">
            <div className="mb-6">
                <h1 className="text-2xl font-bold">Crime</h1>
                <p className="text-sm text-slate-400">Risk it for cash. Get caught and you do time. Energy: {energy}</p>
            </div>

            {jail && (
                <section className="mb-6 rounded-xl border border-red-600/60 bg-red-950/60 p-5">
                    <h2 className="text-lg font-semibold text-red-200">🚔 You are in jail</h2>
                    <p className="mt-1 text-sm text-red-200/80">Caught for: {jail.crime}</p>
                    <p className="mt-2 font-mono text-3xl text-red-100">{mmss(left)}</p>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => post('/crime/bail', {})}
                        className="mt-3 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                    >
                        Pay bail ({formatMoney(jail.bail)})
                    </button>
                </section>
            )}

            <div className="grid gap-3 md:grid-cols-2">
                {crimes.map((c) => (
                    <section key={c.slug} className="rounded-xl border border-white/10 bg-black/40 p-4">
                        <div className="flex items-start justify-between gap-2">
                            <h2 className="font-semibold text-slate-100">{c.name}</h2>
                            <span className="font-mono text-sm text-amber-300">{c.chance}%</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                            Reward {formatMoney(c.min)} – {formatMoney(c.max)} · Jail {c.jail_minutes} min
                        </p>
                        <p className="text-xs capitalize text-slate-500">
                            Uses {c.stat} · {c.energy} energy
                        </p>
                        <button
                            type="button"
                            disabled={busy || jailed || energy < c.energy}
                            onClick={() => post('/crime/attempt', { crime: c.slug })}
                            className="mt-3 rounded-lg border border-amber-400 px-3 py-1.5 text-sm font-semibold text-amber-300 hover:bg-amber-400 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Attempt
                        </button>
                    </section>
                ))}
            </div>

            <section className="mt-8">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">Recent attempts</h2>
                {recent.length === 0 && <p className="text-sm text-slate-500">Clean record so far.</p>}
                <ul className="space-y-1">
                    {recent.map((r) => (
                        <li key={r.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-black/30 px-3 py-2 text-sm">
                            <span className="text-slate-200">{r.crime}</span>
                            <span className={r.success ? 'text-emerald-300' : 'text-red-300'}>
                                {r.success ? `+${formatMoney(r.payout)}` : `Jailed ${r.jail_minutes} min`}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        </GameLayout>
    );
}