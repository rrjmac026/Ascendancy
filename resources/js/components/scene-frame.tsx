import { Head, Link, usePage } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';

export type Place = 'jobs' | 'activities' | 'shops' | 'wallet' | 'inventory' | 'market' | 'businesses' | 'properties' | 'conflicts';

const PLACES: Record<Place, { name: string; icon: string; sky: string; glow: string }> = {
    jobs: { name: 'Job Center', icon: '💼', sky: 'from-cyan-950 via-slate-900 to-slate-950', glow: '#42e0ff' },
    activities: { name: 'Riverside Park & Gym', icon: '🏃', sky: 'from-emerald-950 via-slate-900 to-slate-950', glow: '#3ddc97' },
    shops: { name: 'Meridian Market', icon: '🛒', sky: 'from-fuchsia-950 via-slate-900 to-slate-950', glow: '#ff4fa3' },
    inventory: { name: 'Your Backpack', icon: '🎒', sky: 'from-orange-950 via-slate-900 to-slate-950', glow: '#ff9f43' },
    wallet: { name: 'Meridian Bank', icon: '🏦', sky: 'from-amber-950 via-slate-900 to-slate-950', glow: '#ffd06a' },
    market: { name: 'Riverside Market', icon: '🏪', sky: 'from-teal-950 via-slate-900 to-slate-950', glow: '#2dd4bf' },
    businesses: { name: 'Business District', icon: '🏢', sky: 'from-blue-950 via-slate-900 to-slate-950', glow: '#60a5fa' },
    properties: { name: 'Property Office', icon: '🏗️', sky: 'from-lime-950 via-slate-900 to-slate-950', glow: '#a3e635' },
    conflicts: { name: 'War Room', icon: '⚔️', sky: 'from-red-950 via-slate-900 to-slate-950', glow: '#f87171' },
};
export type Npc = { name: string; icon?: string; /** portrait image, e.g. /images/npc/adaeze.png */ image?: string };

function useTypewriter(text: string) {
    const [n, setN] = useState(0);
    useEffect(() => {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(text.length);
        setN(0);
        const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : v + 1)), 22);
        return () => clearInterval(id);
    }, [text]);
    return { shown: text.slice(0, n), done: n >= text.length };
}

type Props = {
    /** browser tab title, same as GameLayout's `title` */
    title: string;
    place: Place;
    npc: Npc;
    line: string;
    /** optional painted background, e.g. /images/scenes/jobs.jpg */
    image?: string;
    /** your existing page content: it becomes the "choices" panel */
    children: ReactNode;
};

/**
 * Wrap an existing page's content to turn it into a scene:
 * background, NPC portrait, dialogue box, and your UI as the choice panel.
 */
export default function SceneFrame({ title, place, npc, line, image, children }: Props) {
    const p = PLACES[place];
    const { shown, done } = useTypewriter(line);
    const page = usePage<{ flash?: { status?: string }; errors?: Record<string, string> }>().props;
    const game = page.errors?.game; // GameRuleException banner, same key GameLayout reads

    return (
        <div className={`fixed inset-0 z-40 overflow-y-auto bg-gradient-to-b ${p.sky} text-white`} style={image ? { backgroundImage: `url(${image})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
            <Head title={title} />
            {!image && (
                <>
                    <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: `radial-gradient(circle at 25% 70%, ${p.glow}, transparent 55%)` }} />
                    <div aria-hidden className="pointer-events-none absolute -right-10 top-10 select-none text-[22rem] leading-none opacity-[0.07]">{p.icon}</div>
                </>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/40" />

            <div className="relative mx-auto flex min-h-full max-w-6xl flex-col px-4 pb-6 pt-4">
                <div className="flex items-center gap-3">
                    <Link href="/menu" className="rounded-full border border-white/20 bg-slate-950/80 px-4 py-2 text-sm font-semibold backdrop-blur hover:border-amber-400">← Back to town</Link>
                    <h1 className="text-xl font-bold" style={{ color: p.glow }}>{p.icon} {p.name}</h1>
                </div>

                {(page.flash?.status || game) && (
                    <div className="mt-3 space-y-2">
                        {page.flash?.status && <p className="rounded-lg border border-emerald-500/50 bg-emerald-950/80 px-4 py-2 text-sm">{page.flash.status}</p>}
                        {game && <p className="rounded-lg border border-red-500/50 bg-red-950/80 px-4 py-2 text-sm">{game}</p>}
                    </div>
                )}

                <div className="mt-4 grid flex-1 gap-6 md:grid-cols-[minmax(260px,1fr)_minmax(0,1.4fr)]">
                    {/* left: NPC + dialogue */}
                    <div className="flex flex-col justify-end gap-4">
                        <div className="mx-auto grid size-52 place-items-center overflow-hidden rounded-full border-4 bg-slate-900/80 text-8xl shadow-2xl md:size-64 md:text-9xl" style={{ borderColor: p.glow, boxShadow: `0 0 60px -10px ${p.glow}` }}>
                            {npc.image ? <img src={npc.image} alt={npc.name} className="size-full object-cover" /> : (npc.icon ?? '🙂')}
                        </div>
                        <div className="relative rounded-2xl border-2 bg-slate-950/90 p-4 pt-6 backdrop-blur" style={{ borderColor: p.glow }}>
                            <span className="absolute -top-4 left-4 rounded-full px-4 py-1 text-sm font-bold text-slate-950" style={{ background: p.glow }}>{npc.name}</span>
                            <p className="min-h-[3.5rem] leading-relaxed" aria-live="polite">“{shown}”</p>
                            {done && <span aria-hidden className="absolute bottom-2 right-4 animate-bounce" style={{ color: p.glow }}>▼</span>}
                        </div>
                    </div>

                    {/* right: your existing UI as the choices */}
                    <div className="max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/70 p-4 backdrop-blur">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}