import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import HousePicker, { type House } from '@/components/house-picker';
import OnboardingLayout from '@/layouts/onboarding-layout';

type Props = {
    houses: House[];
};

export default function ChooseHome({ houses }: Props) {
    const { data, setData, post, processing, errors } = useForm({ home: '' });

    const chosen = houses.find((h) => h.slug === data.home);
    const free = houses.filter((h) => !h.taken).length;

    function submit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        post('/home');
    }

    return (
        <OnboardingLayout title="Choose your home">
            <div className="mx-auto max-w-3xl rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h1 className="text-xl font-semibold">Choose your home</h1>
                <p className="mt-1 text-sm text-slate-400">
                    Every person in Port Meridian now has their own house. Click a free one on the map. {free} of {houses.length} are free.
                </p>

                <form onSubmit={submit} className="mt-5 space-y-4">
                    <HousePicker houses={houses} value={data.home} onChange={(slug) => setData('home', slug)} />

                    <p className="text-sm text-slate-300">
                        {chosen ? (
                            <>
                                You will live in <strong className="text-amber-400">{chosen.name}</strong> ({chosen.district}).
                            </>
                        ) : (
                            'No house picked yet.'
                        )}
                    </p>
                    {errors.home && <p className="text-sm text-red-400">{errors.home}</p>}

                    <button
                        type="submit"
                        disabled={processing || !data.home}
                        className="w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                        {processing ? 'Moving in...' : 'Move in'}
                    </button>
                </form>
            </div>
        </OnboardingLayout>
    );
}