import { Head, Link, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import GameErrorBanner from '@/components/game-error-banner';

type Shared = {
    flash?: { status: string | null };
    errors?: Record<string, string>;
};

/** Pages opened from the town map: no sidebar, just a way back to town. */
export default function PublicLayout({ title, children }: PropsWithChildren<{ title: string }>) {
    const { flash, errors } = usePage<Shared>().props;

    return (
        <>
            <Head title={title} />
            <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950 bg-[radial-gradient(ellipse_at_top_right,rgba(255,169,10,0.08),transparent_50%)] text-slate-100">
                <div className="mx-auto max-w-5xl px-4 py-4">
                    <Link
                        href="/menu"
                        className="inline-block rounded-full border border-white/20 bg-slate-950/80 px-4 py-2 text-sm font-semibold hover:border-amber-400"
                    >
                        ← Back to town
                    </Link>

                    <main className="mt-6 pb-10">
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
                    </main>
                </div>
            </div>
        </>
    );
}