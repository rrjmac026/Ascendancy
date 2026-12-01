import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import GameLayout from '@/layouts/game-layout';

export default function CreateCharacter() {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
    });

    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        post('/character');
    }

    return (
        <GameLayout title="Create your character">
            <div className="mx-auto max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h1 className="text-xl font-semibold">Create your character</h1>
                <p className="mt-1 text-sm text-slate-400">
                    Everyone starts as an ordinary person in Port Meridian. Your choices shape what you become.
                </p>

                <form onSubmit={submit} className="mt-6 space-y-4">
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium">
                            Character name
                        </label>
                        <input
                            id="name"
                            type="text"
                            autoFocus
                            maxLength={24}
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400"
                        />
                        <p className="mt-1 text-xs text-slate-500">
                            3 to 24 characters. Must start with a letter. Letters, numbers, spaces, _ ' and - only.
                        </p>
                        {errors.name && <p className="mt-1 text-sm text-red-400">{errors.name}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                        {processing ? 'Creating...' : 'Begin your life'}
                    </button>
                </form>
            </div>
        </GameLayout>
    );
}