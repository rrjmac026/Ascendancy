import { Head, Link, usePage } from '@inertiajs/react';
import { useState, type PropsWithChildren } from 'react';
import Sidebar from '@/components/sidebar';
import GameErrorBanner from '@/components/game-error-banner';

type SharedProps = {
    flash: { status: string | null };
    errors: Record<string, string>;
};

type Props = PropsWithChildren<{
    title: string;
}>;

/** Standard page shell: sidebar on desktop, slide-in drawer on mobile. Usage is unchanged: <GameLayout title="Jobs">. */
export default function GameLayout({ title, children }: Props) {
    const { flash, errors } = usePage<SharedProps>().props;
    const [open, setOpen] = useState(false);

    return (
        <>
            <Head title={title} />
            <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top_right,rgba(255,169,10,0.08),transparent_50%)] text-slate-100 lg:flex">
                <Sidebar open={open} onClose={() => setOpen(false)} />

                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-slate-950/85 px-4 py-3 backdrop-blur lg:hidden">
                        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="grid size-10 place-items-center rounded-xl border border-white/10 text-lg">
                            ☰
                        </button>
                        <Link href="/dashboard" className="text-lg font-bold tracking-[0.25em] text-amber-400">
                            ASCENDANCY
                        </Link>
                    </header>

                    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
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