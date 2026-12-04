import { router } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import { formatMoney } from '@/lib/format';
import type { ConflictArmy, ConflictDetail, ConflictMe } from '@/types/game';
import { card, field, formatLeft } from './shared';

export default function ArmyCard({ conflict, me, army }: { conflict: ConflictDetail; me: ConflictMe; army: ConflictArmy }) {
    const [sendCount, setSendCount] = useState(Math.min(10, army.reserve) || 1);
    const [recruitCount, setRecruitCount] = useState(10);
    // One key per attempt: a double-click can't recruit twice, and a success gives the next attempt a new key.
    const [key, setKey] = useState(() => crypto.randomUUID());
    const [busy, setBusy] = useState(false);

    function send(e: FormEvent) {
        e.preventDefault();
        router.post(
            `/conflicts/${conflict.id}/troops`,
            { troops: sendCount },
            { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) },
        );
    }

    function recall() {
        if (!confirm('Call back all your troops that are still on the road?')) return;
        router.post(`/conflicts/${conflict.id}/recall`, {}, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    }

    function recruit(e: FormEvent) {
        e.preventDefault();
        router.post(
            '/army/recruit',
            { count: recruitCount },
            {
                preserveScroll: true,
                headers: { 'Idempotency-Key': key },
                onStart: () => setBusy(true),
                onSuccess: () => setKey(crypto.randomUUID()),
                onFinish: () => setBusy(false),
            },
        );
    }

    const mySide = me.side;

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">Your army</h2>
            <p className="mt-1 text-sm text-slate-400">
                Reserve: <span className="font-mono font-bold text-amber-400">{army.reserve}</span> troops. Troops you send take{' '}
                {formatLeft(army.travel_seconds)} to arrive. Survivors come home when the conflict ends.
            </p>

            {army.marching.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm">
                    {army.marching.map((m, i) => (
                        <li key={i} className={m.side === mySide ? 'text-amber-300' : 'text-slate-400'}>
                            🪖 {m.troops} {m.side === 'attacker' ? conflict.attacker.name : conflict.defender.name} troops arrive in {formatLeft(m.seconds_left)}
                        </li>
                    ))}
                </ul>
            )}

            {army.can_send && army.marching.some((m) => m.side === mySide) && (
                <button
                    type="button"
                    onClick={recall}
                    disabled={busy}
                    className="mt-3 rounded-md border border-amber-400/50 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/10 disabled:opacity-40"
                >
                    ↩ Recall marching troops
                </button>
            )}

            {army.can_send && (
                <form onSubmit={send} className="mt-4 flex flex-wrap items-end gap-3">
                    <div>
                        <label htmlFor="send" className="block text-sm font-medium">
                            Send troops
                        </label>
                        <input
                            id="send"
                            type="number"
                            min={1}
                            max={Math.max(1, army.reserve)}
                            value={sendCount}
                            onChange={(e) => setSendCount(Math.max(1, Number(e.target.value) || 1))}
                            className={field}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy || army.reserve < sendCount}
                        className="rounded-md bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-40"
                    >
                        🪖 Send to {conflict.district}
                    </button>
                    {army.reserve < sendCount && <p className="text-xs text-slate-500">Not enough troops in reserve.</p>}
                </form>
            )}

            {army.can_recruit && (
                <form onSubmit={recruit} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-800 pt-4">
                    <div>
                        <label htmlFor="recruit" className="block text-sm font-medium">
                            Recruit troops
                        </label>
                        <input
                            id="recruit"
                            type="number"
                            min={1}
                            max={army.max_recruit}
                            value={recruitCount}
                            onChange={(e) => setRecruitCount(Math.min(army.max_recruit, Math.max(1, Number(e.target.value) || 1)))}
                            className={field}
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={busy}
                        className="rounded-md bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40"
                    >
                        Recruit ({formatMoney(recruitCount * army.troop_cost)})
                    </button>
                    <p className="w-full text-xs text-slate-500">
                        {formatMoney(army.troop_cost)} per troop, paid from the faction treasury. Up to {army.max_recruit} at a time.
                    </p>
                </form>
            )}

            {!army.can_send && !army.can_recruit && (
                <p className="mt-3 text-xs text-slate-500">Only officers and leaders can send troops. Only leaders can recruit them.</p>
            )}
        </div>
    );
}