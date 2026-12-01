import { Link, router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useCountdown } from '@/hooks/use-countdown';
import GameLayout from '@/layouts/game-layout';
import { formatDateTime, formatDuration, formatMoney } from '@/lib/format';
import type { Activity, Character } from '@/types/game';
import SceneFrame from '@/components/scene-frame';

type Props = {
    character: Character;
    current: Activity | null;
    recent: Activity[];
    job: { name: string; wage: number; shift_minutes: number; energy_cost: number } | null;
    training: { minutes: number; energy_cost: number; gain: number; stat_cap: number };
};

function describe(activity: Activity): string {
    if (activity.type === 'shift') {
        return `Shift as ${activity.payload.job_name ?? 'worker'}`;
    }

    return `Training ${activity.payload.stat ?? ''}`.trim();
}

function CurrentActivity({ activity }: { activity: Activity }) {
    const remaining = useCountdown(activity.seconds_remaining);

    // Once the timer hits zero, the scheduler finishes it within about a minute. Poll until it does.
    useEffect(() => {
        if (remaining > 0) {
            return undefined;
        }

        const timer = setInterval(() => {
            router.reload({ only: ['current', 'recent', 'character'] });
        }, 5000);

        return () => clearInterval(timer);
    }, [remaining]);

    return (
        <section className="rounded-xl border border-amber-700 bg-slate-900 p-6">
            <h2 className="text-sm font-medium uppercase tracking-wide text-amber-400">In progress</h2>
            <p className="mt-2 text-lg font-semibold">{describe(activity)}</p>

            {remaining > 0 ? (
                <p className="mt-3 font-mono text-3xl text-amber-400">{formatDuration(remaining)}</p>
            ) : (
                <p className="mt-3 text-sm text-slate-400">Wrapping up...</p>
            )}

            <p className="mt-2 text-xs text-slate-500">
                You can leave this page. The world keeps going while you are away.
            </p>
        </section>
    );
}

export default function Activities({ character, current, recent, job, training }: Props) {
    const [startingShift, setStartingShift] = useState(false);

    const trainable = Object.entries(character.stats ?? {})
        .filter(([, value]) => value < training.stat_cap)
        .map(([key]) => key);

    const trainingForm = useForm({ stat: trainable[0] ?? '' });

    function startShift() {
        router.post(
            '/activities/shift',
            {},
            {
                onStart: () => setStartingShift(true),
                onFinish: () => setStartingShift(false),
            },
        );
    }

    function startTraining(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        trainingForm.post('/activities/training');
    }

    const energyPercent = Math.round((character.energy / character.max_energy) * 100);

    return (
        <SceneFrame
            title="Activities"
            place="activities"
            npc={{ name: 'Ms. Adaeze', icon: '👩‍💼' }}
            line="Everyone starts somewhere. Pick a position and I'll set you up."
        >

            <h1 className="text-2xl font-semibold">Activities</h1>

            <div className="mt-4 max-w-sm">
                <div className="flex justify-between text-sm">
                    <span className="font-medium">Energy</span>
                    <span className="text-slate-400">
                        {character.energy} / {character.max_energy}
                    </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-amber-500" style={{ width: `${energyPercent}%` }} />
                </div>
            </div>

            <div className="mt-6 space-y-6">
                {current ? (
                    <CurrentActivity activity={current} />
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                            <h2 className="text-lg font-semibold">Work a shift</h2>

                            {job ? (
                                <>
                                    <p className="mt-2 text-sm text-slate-400">{job.name}</p>
                                    <p className="mt-1 text-sm text-slate-400">
                                        Pays {formatMoney(job.wage)} · {job.shift_minutes} min · {job.energy_cost} energy
                                    </p>
                                    <button
                                        type="button"
                                        onClick={startShift}
                                        disabled={startingShift || character.energy < job.energy_cost}
                                        className="mt-4 w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        {character.energy < job.energy_cost ? 'Not enough energy' : 'Start shift'}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <p className="mt-2 text-sm text-slate-400">You need a job before you can work.</p>
                                    <Link
                                        href="/jobs"
                                        className="mt-4 block w-full rounded-md border border-slate-700 px-4 py-2 text-center text-sm hover:bg-slate-800"
                                    >
                                        Find a job
                                    </Link>
                                </>
                            )}
                        </section>

                        <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                            <h2 className="text-lg font-semibold">Train</h2>
                            <p className="mt-2 text-sm text-slate-400">
                                +{training.gain} to one stat · {training.minutes} min · {training.energy_cost} energy
                            </p>

                            {trainable.length > 0 ? (
                                <form onSubmit={startTraining} className="mt-4 space-y-3">
                                    <select
                                        value={trainingForm.data.stat}
                                        onChange={(e) => trainingForm.setData('stat', e.target.value)}
                                        className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm capitalize"
                                    >
                                        {trainable.map((stat) => (
                                            <option key={stat} value={stat}>
                                                {stat} ({character.stats?.[stat]})
                                            </option>
                                        ))}
                                    </select>
                                    {trainingForm.errors.stat && (
                                        <p className="text-sm text-red-400">{trainingForm.errors.stat}</p>
                                    )}
                                    <button
                                        type="submit"
                                        disabled={trainingForm.processing || character.energy < training.energy_cost}
                                        className="w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        {character.energy < training.energy_cost ? 'Not enough energy' : 'Start training'}
                                    </button>
                                </form>
                            ) : (
                                <p className="mt-4 text-sm text-slate-400">All your stats are maxed out.</p>
                            )}
                        </section>
                    </div>
                )}

                <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                    <h2 className="text-lg font-semibold">Recent activity</h2>

                    {recent.length === 0 ? (
                        <p className="mt-3 text-sm text-slate-400">Nothing finished yet.</p>
                    ) : (
                        <ul className="mt-3 divide-y divide-slate-800">
                            {recent.map((activity) => (
                                <li key={activity.id} className="flex items-center justify-between py-3 text-sm">
                                    <div>
                                        <p>{describe(activity)}</p>
                                        {activity.processed_at && (
                                            <p className="text-xs text-slate-500">
                                                {formatDateTime(activity.processed_at)}
                                            </p>
                                        )}
                                    </div>
                                    <span className="font-mono text-amber-400">
                                        {activity.type === 'shift' && activity.payload.wage !== undefined
                                            ? `+${formatMoney(activity.payload.wage)}`
                                            : activity.payload.gain !== undefined
                                              ? `+${activity.payload.gain} ${activity.payload.stat ?? ''}`
                                              : ''}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </SceneFrame>
    );
}