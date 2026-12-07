import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState, type PropsWithChildren } from 'react';
import Sidebar from '@/components/sidebar';
import GameErrorBanner from '@/components/game-error-banner';


type WarAlert = {
    id: number;
    role: 'attacker' | 'defender';
    attacker: string;
    defender: string;
    district: string;
    phase: 'preparation' | 'active' | 'ending' | 'resolved';
    my_status: 'none' | 'in' | 'benched';
    can_join: boolean;
    seconds_left: number;
};

type SharedProps = {
    flash: { status: string | null };
    errors: Record<string, string>;
    war_alert?: WarAlert | null;
};

const WAR_PHASE: Record<WarAlert['phase'], string> = {
    preparation: 'preparing',
    active: 'fighting now',
    ending: 'ending',
    resolved: 'finished',
};

type Props = PropsWithChildren<{
    title: string;
}>;

/** Standard page shell: sidebar on desktop, slide-in drawer on mobile. Usage is unchanged: <GameLayout title="Jobs">. */
export default function GameLayout({ title, children }: Props) {
    const { flash, errors, war_alert } = usePage<SharedProps>().props;
    const { url } = usePage();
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
                        {war_alert && !url.startsWith(`/conflicts/${war_alert.id}`) && (
                            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-600/60 bg-red-950/80 px-4 py-3 text-sm text-red-200">
                                <Link href={`/conflicts/${war_alert.id}`} className="min-w-0 flex-1 hover:text-red-100">
                                    {war_alert.role === 'defender'
                                        ? `⚠ ${war_alert.attacker} declared war on your faction over ${war_alert.district}.`
                                        : `⚔ Your war against ${war_alert.defender} over ${war_alert.district} is on.`}
                                    <span className="ml-2 font-semibold">{WAR_PHASE[war_alert.phase]} · open →</span>
                                </Link>
                                {war_alert.can_join && (
                                    <button
                                        type="button"
                                        onClick={() => router.post(`/conflicts/${war_alert.id}/join`, {}, { preserveScroll: true })}
                                        className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:brightness-110"
                                    >
                                        Join the war
                                    </button>
                                )}
                                {war_alert.my_status === 'in' && <span className="text-xs font-semibold text-emerald-300">✔ You're on the roster</span>}
                                {war_alert.my_status === 'benched' && <span className="text-xs font-semibold text-amber-300">Benched</span>}
                            </div>
                        )}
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