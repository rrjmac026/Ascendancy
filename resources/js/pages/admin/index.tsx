import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import GameLayout from '@/layouts/game-layout';


type Props = {
    stats: { users: number; characters: number; pending_activities: number };
    activities: { id: number; character_name: string | null; type: string; due_at: string }[];
};

const input = 'w-full rounded-md border border-slate-800 bg-slate-950 px-3 py-2 text-sm';
const button = 'rounded-md bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50';

// crypto.randomUUID only exists on https or localhost.
const newKey = () =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function AdminIndex({ stats, activities }: Props) {
    const [grant, setGrant] = useState({ character_name: '', amount: '', reason: '' });
    const [reasons, setReasons] = useState<Record<number, string>>({});
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const cards = [
        { label: 'Users', value: stats.users },
        { label: 'Characters', value: stats.characters },
        { label: 'Pending activities', value: stats.pending_activities },
    ];

    const submitGrant = (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        router.post('/admin/grant-money', { ...grant, idempotency_key: newKey() }, {
            preserveScroll: true,
            onStart: () => setBusy(true),
            onFinish: () => setBusy(false),
            onError: (errs) => setErrors(errs),
            onSuccess: () => setGrant({ character_name: '', amount: '', reason: '' }),
        });
    };

    const complete = (id: number) => {
        router.post(`/admin/activities/${id}/complete`, { reason: reasons[id] ?? '' }, { preserveScroll: true });
    };

    const errorList = Object.values(errors);

    return (
        <GameLayout title="Admin">
            <div className="grid gap-6 md:grid-cols-3">
                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 md:col-span-3">
                    <h1 className="text-xl font-semibold">Admin</h1>
                    <p className="mt-1 text-sm text-slate-400">Staff tools. Every action is logged with a reason.</p>
                    <Link href="/admin/settings" className="mt-3 inline-block rounded-md border border-amber-500/40 px-3 py-1.5 text-sm text-amber-400 hover:bg-amber-500/10">
                        Game settings →
                    </Link>
                    <Link href="/admin/audit" className="mt-3 ml-2 inline-block rounded-md border border-amber-500/40 px-3 py-1.5 text-sm text-amber-400 hover:bg-amber-500/10">
                        Audit log →
                    </Link>
                </section>

                {cards.map((c) => (
                    <section key={c.label} className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                        <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">{c.label}</h2>
                        <p className="mt-2 font-mono text-3xl text-amber-400">{c.value}</p>
                    </section>
                ))}

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 md:col-span-3">
                    <h2 className="text-lg font-semibold">Grant money</h2>
                    <form onSubmit={submitGrant} className="mt-4 grid gap-3 md:grid-cols-4">
                        <input className={input} placeholder="Character name" value={grant.character_name}
                            onChange={(e) => setGrant({ ...grant, character_name: e.target.value })} />
                        <input className={input} placeholder="Amount (25.50, no commas)" inputMode="decimal" value={grant.amount}
                            onChange={(e) => setGrant({ ...grant, amount: e.target.value })} />
                        <input className={input} placeholder="Reason (min 5 characters)" value={grant.reason}
                            onChange={(e) => setGrant({ ...grant, reason: e.target.value })} />
                        <button className={button} disabled={busy}>{busy ? 'Granting...' : 'Grant'}</button>
                    </form>
                    {errorList.length > 0 && (
                        <ul role="alert" className="mt-3 space-y-1 text-sm text-red-300">
                            {errorList.map((m, i) => (
                                <li key={i}>{m}</li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6 md:col-span-3">
                    <h2 className="text-lg font-semibold">Pending activities</h2>
                    {activities.length === 0 && <p className="mt-2 text-sm text-slate-400">Nothing pending.</p>}
                    <ul className="mt-4 space-y-3">
                        {activities.map((a) => (
                            <li key={a.id} className="grid items-center gap-3 rounded-md bg-slate-950 p-3 text-sm md:grid-cols-4">
                                <span>{a.character_name} <span className="text-slate-500">· {a.type}</span></span>
                                <span className="text-slate-400">due {new Date(a.due_at).toLocaleString()}</span>
                                <input className={input} placeholder="Reason" value={reasons[a.id] ?? ''}
                                    onChange={(e) => setReasons({ ...reasons, [a.id]: e.target.value })} />
                                <button className={button} onClick={() => complete(a.id)}>Complete now</button>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </GameLayout>
    );
}