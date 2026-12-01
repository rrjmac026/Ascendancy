import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatDateTime, formatMoney, parseMoney } from '@/lib/format';
import { idempotencyHeaders, newIdempotencyKey } from '@/lib/idempotency';
import type { Transaction, Wallet } from '@/types/game';
import SceneFrame from '@/components/scene-frame';

type Props = {
    wallet: Wallet;
    transactions: Transaction[];
};

export default function WalletPage({ wallet, transactions }: Props) {
    const form = useForm({
        recipient: '',
        amount: '',
        reason: '',
    });

    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const minor = parseMoney(form.data.amount);
        if (minor === null || minor < 1) {
            form.setError('amount', 'Enter an amount like 25 or 25.50.');
            return;
        }

        // The server wants whole minor units; the form shows normal money.
        form.transform((data) => ({ ...data, amount: minor }));
        form.post('/wallet/transfers', {
            headers: idempotencyHeaders(newIdempotencyKey()),
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    const inputClass =
        'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';

    return (
        <SceneFrame
            title="Wallet"
            place="wallet"
            npc={{ name: 'Ms. Adaeze', icon: '👩‍💼' }}
            line="Manage your in-game currency."
        >

            <h1 className="text-2xl font-semibold">Wallet</h1>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Available</h2>
                    <p className="mt-2 font-mono text-3xl text-amber-400">{formatMoney(wallet.available)}</p>
                    <dl className="mt-4 space-y-1 text-sm text-slate-400">
                        <div className="flex justify-between">
                            <dt>Balance</dt>
                            <dd className="font-mono">{formatMoney(wallet.balance)}</dd>
                        </div>
                        <div className="flex justify-between">
                            <dt>Reserved</dt>
                            <dd className="font-mono">{formatMoney(wallet.reserved)}</dd>
                        </div>
                    </dl>
                </section>

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-lg font-semibold">Send money</h2>

                    <form onSubmit={submit} className="mt-4 space-y-3">
                        <div>
                            <label htmlFor="recipient" className="block text-sm font-medium">
                                Character name
                            </label>
                            <input
                                id="recipient"
                                type="text"
                                value={form.data.recipient}
                                onChange={(e) => form.setData('recipient', e.target.value)}
                                className={inputClass}
                            />
                            {form.errors.recipient && (
                                <p className="mt-1 text-sm text-red-400">{form.errors.recipient}</p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="amount" className="block text-sm font-medium">
                                Amount
                            </label>
                            <input
                                id="amount"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={form.data.amount}
                                onChange={(e) => form.setData('amount', e.target.value)}
                                className={inputClass}
                            />
                            {form.errors.amount && <p className="mt-1 text-sm text-red-400">{form.errors.amount}</p>}
                        </div>

                        <div>
                            <label htmlFor="reason" className="block text-sm font-medium">
                                Note (optional)
                            </label>
                            <input
                                id="reason"
                                type="text"
                                maxLength={120}
                                value={form.data.reason}
                                onChange={(e) => form.setData('reason', e.target.value)}
                                className={inputClass}
                            />
                            {form.errors.reason && <p className="mt-1 text-sm text-red-400">{form.errors.reason}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                        >
                            {form.processing ? 'Sending...' : 'Send'}
                        </button>
                    </form>
                </section>
            </div>

            <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h2 className="text-lg font-semibold">Recent transactions</h2>

                {transactions.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-400">No transactions yet.</p>
                ) : (
                    <ul className="mt-3 divide-y divide-slate-800">
                        {transactions.map((t) => {
                            const incoming = t.to_wallet_id === wallet.id;

                            return (
                                <li key={t.id} className="flex items-center justify-between py-3 text-sm">
                                    <div>
                                        <p className="capitalize">{t.type.replace(/_/g, ' ')}</p>
                                        <p className="text-xs text-slate-500">
                                            {t.reason ? `${t.reason} · ` : ''}
                                            {formatDateTime(t.created_at)}
                                        </p>
                                    </div>
                                    <span className={`font-mono ${incoming ? 'text-emerald-400' : 'text-red-400'}`}>
                                        {incoming ? '+' : '-'}
                                        {formatMoney(t.amount)}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>
        </SceneFrame>
    );
}