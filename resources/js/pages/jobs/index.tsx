import { Link, router } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { Employment, JobPosition } from '@/types/game';
import SceneFrame from '@/components/scene-frame';

type Props = {
    positions: JobPosition[];
    employment: Employment | null;
};

export default function Jobs({ positions, employment }: Props) {
    const hasJob = employment !== null;

    function apply(id: number) {
        router.post(`/jobs/${id}/apply`, {}, { preserveScroll: true });
    }

    function quit() {
        if (window.confirm('Quit your current job?')) {
            router.delete('/employment', { preserveScroll: true });
        }
    }

    return (
         <SceneFrame
            title="Jobs"
            place="jobs"
            npc={{ name: 'Ms. Adaeze', icon: '👩‍💼' }}
            line="Everyone starts somewhere. Pick a position and I'll set you up."
        >
            <h1 className="text-2xl font-semibold">Jobs</h1>

            <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
                <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">Current job</h2>

                {employment ? (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="text-lg font-semibold">{employment.position.name}</p>
                            <p className="text-sm text-slate-400">
                                {formatMoney(employment.position.wage)} per shift · {employment.position.shift_minutes}{' '}
                                min · {employment.position.energy_cost} energy
                            </p>
                        </div>

                        <div className="flex gap-2">
                            <Link
                                href="/activities"
                                className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                            >
                                Go to work
                            </Link>
                            <button
                                type="button"
                                onClick={quit}
                                className="rounded-md border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
                            >
                                Quit
                            </button>
                        </div>
                    </div>
                ) : (
                    <p className="mt-3 text-sm text-slate-400">You are unemployed. Pick a position below.</p>
                )}
            </section>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
                {positions.map((position) => {
                    const requirements = Object.entries(position.min_stats ?? {});
                    const missing = Object.entries(position.missing_requirements ?? {});
                    const isCurrent = employment?.position.id === position.id;

                    return (
                        <article key={position.id} className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-semibold">{position.name}</h3>
                                    {position.location && <p className="text-xs text-slate-500">{position.location}</p>}
                                </div>
                                <span className="font-mono text-sm text-amber-400">{formatMoney(position.wage)}</span>
                            </div>

                            {position.description && (
                                <p className="mt-2 text-sm text-slate-400">{position.description}</p>
                            )}

                            <p className="mt-3 text-xs text-slate-500">
                                {position.shift_minutes} min per shift · {position.energy_cost} energy
                            </p>

                            {requirements.length > 0 && (
                                <p className="mt-1 text-xs text-slate-500">
                                    Requires:{' '}
                                    {requirements.map(([stat, value]) => `${stat} ${value}`).join(', ')}
                                </p>
                            )}

                            {missing.length > 0 && (
                                <p className="mt-1 text-xs text-red-400">
                                    {missing
                                        .map(([stat, m]) => `${stat} ${m.current}/${m.required}`)
                                        .join(', ')}
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={() => apply(position.id)}
                                disabled={hasJob || !position.eligible}
                                className="mt-4 w-full rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {isCurrent ? 'Your current job' : hasJob ? 'Quit your job first' : 'Apply'}
                            </button>
                        </article>
                    );
                })}
            </div>
        </SceneFrame>
    );
}