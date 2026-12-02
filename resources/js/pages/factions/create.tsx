import { useForm } from '@inertiajs/react';
import { useState, type FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { FactionTypeOption } from '@/types/game';

type Props = {
    types: FactionTypeOption[];
    founding_cost: number;
};

export default function CreateFaction({ types, founding_cost }: Props) {
    // One key per page visit, so a double-click can never charge twice.
    const [key] = useState(() => crypto.randomUUID());
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        type: types[0]?.value ?? '',
        description: '',
    });

    // The key is sent as a header, not a form field, so it isn't in the typed errors.
    const keyError = (errors as Record<string, string | undefined>).idempotency_key;

    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        post('/factions', { headers: { 'Idempotency-Key': key } });
    }

    const input = 'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';

    return (
        <GameLayout title="Found a faction">
            <div className="mx-auto max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h1 className="text-xl font-semibold">Found a faction</h1>
                <p className="mt-1 text-sm text-slate-400">
                    Founding costs {formatMoney(founding_cost)}. The fee is spent, not stored in the treasury.
                </p>

                <form onSubmit={submit} className="mt-6 space-y-4">
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium">
                            Name
                        </label>
                        <input id="name" type="text" maxLength={32} value={data.name} onChange={(e) => setData('name', e.target.value)} className={input} />
                        {errors.name && <p className="mt-1 text-sm text-red-400">{errors.name}</p>}
                    </div>

                    <div>
                        <label htmlFor="type" className="block text-sm font-medium">
                            Type
                        </label>
                        <select id="type" value={data.type} onChange={(e) => setData('type', e.target.value)} className={input}>
                            {types.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </select>
                        {errors.type && <p className="mt-1 text-sm text-red-400">{errors.type}</p>}
                    </div>

                    <div>
                        <label htmlFor="description" className="block text-sm font-medium">
                            Description (optional)
                        </label>
                        <textarea
                            id="description"
                            rows={3}
                            maxLength={500}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            className={input}
                        />
                        {errors.description && <p className="mt-1 text-sm text-red-400">{errors.description}</p>}
                    </div>

                    {keyError && <p className="text-sm text-red-400">{keyError}</p>}

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                        {processing ? 'Founding...' : 'Found faction'}
                    </button>
                </form>
            </div>
        </GameLayout>
    );
}