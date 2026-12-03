import { Link, router } from '@inertiajs/react';
import { useEffect, useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { BusinessCurrentJob, BusinessRecentJob, BusinessRecipe, BusinessSummary, StockRow } from '@/types/game';

type Props = {
    business: BusinessSummary;
    treasury: { balance: number };
    stock: StockRow[];
    backpack: StockRow[];
    recipes: BusinessRecipe[];
    current_job: BusinessCurrentJob | null;
    recent_jobs: BusinessRecentJob[];
};

/** "25.50" -> 2550, using string math (no floats). Assumes two decimal places. */
function toMinor(text: string): number | null {
    const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
    if (!m) return null;
    return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

function formatLeft(total: number): string {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}h ${m}m ${s}s` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function MoneyForm({ label, action }: { label: string; action: string }) {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const minor = toMinor(text);

    function submit(e: FormEvent) {
        e.preventDefault();
        if (minor === null || minor <= 0) return;
        router.post(
            action,
            { amount: minor },
            {
                headers: { 'Idempotency-Key': crypto.randomUUID() },
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onSuccess: () => setText(''),
            },
        );
    }

    return (
        <form onSubmit={submit} className="flex items-end gap-2">
            <div className="flex-1">
                <label className="block text-xs text-slate-400">{label}</label>
                <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400"
                />
            </div>
            <button
                type="submit"
                disabled={busy || minor === null || minor <= 0}
                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
                {label}
            </button>
        </form>
    );
}

function ItemMover({ rows, action, verb, empty }: { rows: StockRow[]; action: string; verb: string; empty: string }) {
    const [slug, setSlug] = useState(rows[0]?.slug ?? '');
    const [qty, setQty] = useState('1');
    const [busy, setBusy] = useState(false);

    if (rows.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;

    const current = rows.find((r) => r.slug === slug) ?? rows[0];
    const amount = Number(qty);
    const valid = Number.isInteger(amount) && amount >= 1 && amount <= current.quantity;

    function submit(e: FormEvent) {
        e.preventDefault();
        if (!valid) return;
        router.post(
            action,
            { item: current.slug, quantity: amount },
            { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
        );
    }

    const field = 'rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';

    return (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
            <select value={current.slug} onChange={(e) => setSlug(e.target.value)} className={`${field} flex-1`} aria-label="Item">
                {rows.map((r) => (
                    <option key={r.slug} value={r.slug}>
                        {r.name} (x{r.quantity})
                    </option>
                ))}
            </select>
            <input
                type="number"
                min={1}
                max={current.quantity}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={`${field} w-24`}
                aria-label="Quantity"
            />
            <button
                type="submit"
                disabled={busy || !valid}
                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
                {verb}
            </button>
        </form>
    );
}

const card = 'rounded-xl border border-slate-800 bg-slate-900 p-5';

export default function BusinessShow({ business, treasury, stock, backpack, recipes, current_job, recent_jobs }: Props) {
    const job = current_job;
    const [left, setLeft] = useState(job?.seconds_remaining ?? 0);
    const dueAt = job?.due_at;

    // Reset the countdown whenever the server sends a new job or time.
    useEffect(() => {
        setLeft(job?.seconds_remaining ?? 0);
    }, [dueAt, job?.seconds_remaining]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!dueAt) return;
        const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => clearInterval(id);
    }, [dueAt]);

    // Once the timer hits zero, poll until the scheduler completes the job.
    const waiting = dueAt !== undefined && left <= 0;
    useEffect(() => {
        if (!waiting) return;
        const id = setInterval(() => {
            router.reload({ only: ['current_job', 'recent_jobs', 'stock', 'backpack', 'treasury'] });
        }, 5000);
        return () => clearInterval(id);
    }, [waiting]);

    const base = `/businesses/${business.slug}`;

    return (
        <GameLayout title={business.name}>
            <div className="mx-auto max-w-3xl space-y-4">
                <Link href="/businesses" className="text-sm text-slate-400 hover:text-amber-400">
                    ← Your businesses
                </Link>

                <div className={card}>
                    <h1 className="text-2xl font-bold">{business.name}</h1>
                    <p className="text-sm text-slate-400">{business.type_label}</p>
                    <p className="mt-1 text-sm text-slate-500">
                        {business.location_name ? `📍 ${business.location_name}` : 'No building (operates from nowhere in particular)'}
                    </p>
                    {business.description && <p className="mt-3 text-sm text-slate-300">{business.description}</p>}

                    <Link
                        href={`${base}/storefront`}
                        className="mt-3 inline-block rounded-md border border-slate-700 px-3 py-1 text-xs hover:border-amber-400"
                    >
                        Manage storefront →
                    </Link>
                </div>

                <div className={card}>
                    <h2 className="text-lg font-semibold">Treasury</h2>
                    <p className="mt-1 font-mono text-2xl font-bold text-amber-400">{formatMoney(treasury.balance)}</p>
                    <div className="mt-4 space-y-3">
                        <MoneyForm label="Deposit" action={`${base}/funds/deposit`} />
                        <MoneyForm label="Withdraw" action={`${base}/funds/withdraw`} />
                    </div>
                </div>

                <div className={card}>
                    <h2 className="text-lg font-semibold">Production</h2>

                    {job ? (
                        <div className="mt-3 rounded-lg border border-amber-400/40 bg-slate-950 p-4">
                            <p className="font-semibold">
                                {job.recipe_name} → {job.output_quantity} x {job.output_name}
                            </p>
                            <p className="mt-1 font-mono text-xl font-bold text-amber-400">
                                {left > 0 ? formatLeft(left) : 'Finishing up...'}
                            </p>
                            {job.blocked && (
                                <p className="mt-2 text-sm text-red-300">
                                    Storage is full, so the finished goods are waiting. Free up space and it will complete shortly.
                                </p>
                            )}
                            <p className="mt-2 text-xs text-slate-500">It keeps running while you are away.</p>
                        </div>
                    ) : recipes.length === 0 ? (
                        <p className="mt-3 text-sm text-slate-400">No recipes are available for this business type yet.</p>
                    ) : (
                        <ul className="mt-3 space-y-3">
                            {recipes.map((r) => {
                                const ready = r.inputs.every((i) => i.have >= i.qty);
                                return (
                                    <li key={r.slug} className="rounded-lg border border-slate-800 bg-slate-950 p-4">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold">{r.name}</p>
                                                <p className="text-xs text-slate-400">
                                                    Makes {r.output_quantity} x {r.output_name} in {r.duration_minutes} min
                                                </p>
                                                <ul className="mt-2 space-y-0.5 text-sm">
                                                    {r.inputs.map((i) => (
                                                        <li key={i.name} className={i.have >= i.qty ? 'text-slate-300' : 'text-red-300'}>
                                                            {i.name}: {i.have} / {i.qty} in storage
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={!ready}
                                                onClick={() => router.post(`${base}/production`, { recipe: r.slug }, { preserveScroll: true })}
                                                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
                                            >
                                                Start
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    {recent_jobs.length > 0 && (
                        <div className="mt-4">
                            <h3 className="text-sm font-medium text-slate-400">Recently finished</h3>
                            <ul className="mt-2 divide-y divide-slate-800 text-sm">
                                {recent_jobs.map((j) => (
                                    <li key={j.id} className="flex justify-between py-1.5">
                                        <span>
                                            {j.output_quantity} x {j.output_name}
                                        </span>
                                        <span className="text-xs text-slate-500">{j.processed_at ? new Date(j.processed_at).toLocaleString() : ''}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>

                <div className={card}>
                    <h2 className="text-lg font-semibold">Storage</h2>
                    {stock.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">Nothing in storage yet.</p>
                    ) : (
                        <ul className="mt-2 divide-y divide-slate-800 text-sm">
                            {stock.map((s) => (
                                <li key={s.slug} className="flex justify-between py-1.5">
                                    <span>{s.name}</span>
                                    <span className="font-mono text-amber-400">x{s.quantity}</span>
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className="mt-5 space-y-5">
                        <div>
                            <h3 className="mb-2 text-sm font-medium text-slate-400">Move from your backpack into storage</h3>
                            <ItemMover rows={backpack} action={`${base}/stock/deposit`} verb="Store" empty="Your backpack is empty." />
                        </div>
                        <div>
                            <h3 className="mb-2 text-sm font-medium text-slate-400">Take from storage into your backpack</h3>
                            <ItemMover rows={stock} action={`${base}/stock/withdraw`} verb="Take" empty="Storage is empty." />
                        </div>
                    </div>
                </div>
            </div>
        </GameLayout>
    );
}