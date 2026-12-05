import { Head, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import GameErrorBanner from '@/components/game-error-banner';

type Shared = {
    flash?: { status: string | null };
    errors?: Record<string, string>;
};

/** Setup screens (character creation, home choice): no sidebar, no navigation. */
export default function OnboardingLayout({ title, children }: PropsWithChildren<{ title: string }>) {
    const { flash, errors } = usePage<Shared>().props;

    return (
        <>
            <Head title={title} />
            <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top_right,rgba(255,169,10,0.08),transparent_50%)] px-4 py-8 text-slate-100">
                <div className="mx-auto max-w-4xl">
                    <div className="mb-6 text-center text-3xl font-bold tracking-[0.25em] text-amber-400">ASCENDANCY</div>

                    {flash?.status && (
                        <div role="status" className="mb-6 rounded-xl border border-emerald-600/60 bg-emerald-950/80 px-4 py-3 text-sm text-emerald-200">
                            {flash.status}
                        </div>
                    )}
                    {errors?.game && (
                        <div role="alert" className="mb-6 rounded-xl border border-red-600/60 bg-red-950/80 px-4 py-3 text-sm text-red-200">
                            {errors.game}
                        </div>
                    )}
                    <GameErrorBanner />
                    {children}
                </div>
            </div>
        </>
    );
}