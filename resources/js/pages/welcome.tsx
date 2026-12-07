import { Head, Link, usePage } from '@inertiajs/react';

type SharedProps = {
    auth: {
        user: { id: number; name: string; email: string } | null;
    };
};

const IMG = '/images/ui';

const FEATURES = [
    {
        title: 'Live',
        tag: 'Life & work',
        art: 'city.jpg',
        body: 'Build a character, pick a home, take jobs and train your stats. Your city keeps moving while you are away.',
    },
    {
        title: 'Earn',
        tag: 'Economy',
        art: 'coins.jpg',
        body: 'Run businesses, produce goods, sell on the player market and buy property across the districts.',
    },
    {
        title: 'Rule',
        tag: 'Factions',
        art: 'bull.jpg',
        body: 'Found a faction, recruit members, fill a treasury and take control of districts for hourly income.',
    },
    {
        title: 'Conquer',
        tag: 'Faction wars',
        art: 'army.jpg',
        body: 'Prepare a roster, stake your treasury and fight for influence. Every war ends in a single roll of power.',
    },
];

const SYSTEMS = [
    { label: 'Jobs', icon: 'jobs.png' },
    { label: 'Homes', icon: 'home.png' },
    { label: 'Wallet', icon: 'wallet.png' },
    { label: 'Backpack', icon: 'backpack.png' },
    { label: 'Properties', icon: 'properties.png' },
    { label: 'Stats', icon: 'stats.png' },
    { label: 'Factions', icon: 'faction.png' },
    { label: 'Wars', icon: 'conflicts.png' },
];

const STEPS = [
    {
        n: '01',
        title: 'Create your character',
        body: 'Pick a name and start with cash, energy and five base stats.',
    },
    {
        n: '02',
        title: 'Choose a home',
        body: 'Find a house on the world map. Your life in Port Meridian starts there.',
    },
    {
        n: '03',
        title: 'Rise',
        body: 'Work, trade, join a faction and fight for the districts that pay.',
    },
];

function Ctas({ signedIn, center = true }: { signedIn: boolean; center?: boolean }) {
    const primary =
        'group relative inline-flex items-center justify-center overflow-hidden rounded-lg bg-gradient-to-b from-amber-400 to-orange-500 px-7 py-3 text-sm font-bold uppercase tracking-widest text-[#1a1004] shadow-[0_0_30px_-4px_rgba(251,146,60,0.6)] transition hover:from-amber-300 hover:to-orange-400 hover:shadow-[0_0_40px_-2px_rgba(251,146,60,0.8)] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080d]';
    const ghost =
        'inline-flex items-center justify-center rounded-lg border border-amber-500/40 bg-black/30 px-7 py-3 text-sm font-semibold uppercase tracking-widest text-amber-100 backdrop-blur transition hover:border-amber-400 hover:bg-amber-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07080d]';

    return (
        <div className={`flex flex-col gap-3 sm:flex-row ${center ? 'items-center justify-center' : ''}`}>
            {signedIn ? (
                <Link href="/dashboard" className={primary}>
                    Enter the city
                </Link>
            ) : (
                <>
                    <Link href="/register" className={primary}>
                        Start your ascent
                    </Link>
                    <Link href="/login" className={ghost}>
                        Log in
                    </Link>
                </>
            )}
        </div>
    );
}

function SectionHeading({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
    return (
        <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-500">{eyebrow}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h2>
            {sub && <p className="mt-3 text-slate-400">{sub}</p>}
            <div className="mx-auto mt-5 h-px w-24 bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
        </div>
    );
}

export default function Welcome() {
    const { auth } = usePage<SharedProps>().props;
    const signedIn = !!auth.user;

    return (
        <>
            <Head title="Welcome" />

            <style>{`
                @keyframes asc-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
                @keyframes asc-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
                @keyframes asc-glow { 0%,100% { opacity: .55; } 50% { opacity: .9; } }
                .asc-rise { animation: asc-rise .8s cubic-bezier(.2,.7,.2,1) both; }
                .asc-d1 { animation-delay: .12s; } .asc-d2 { animation-delay: .24s; } .asc-d3 { animation-delay: .36s; }
                .asc-float { animation: asc-float 6s ease-in-out infinite; }
                .asc-glow { animation: asc-glow 4s ease-in-out infinite; }
                @media (prefers-reduced-motion: reduce) {
                    .asc-rise, .asc-float, .asc-glow { animation: none !important; }
                }
            `}</style>

            <div className="min-h-screen bg-[#07080d] text-slate-100 antialiased">
                {/* Top bar */}
                <header className="absolute inset-x-0 top-0 z-30">
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
                        <div className="flex items-center gap-2.5">
                            <img src={`${IMG}/crest.png`} alt="" className="h-9 w-auto" />
                            <span className="text-sm font-bold uppercase tracking-[0.3em] text-amber-400">Ascendancy</span>
                        </div>
                        <nav className="flex items-center gap-2 text-sm">
                            {signedIn ? (
                                <Link
                                    href="/dashboard"
                                    className="rounded-md border border-amber-500/40 bg-black/30 px-4 py-1.5 font-semibold text-amber-100 backdrop-blur hover:bg-amber-500/10"
                                >
                                    Dashboard
                                </Link>
                            ) : (
                                <>
                                    <Link href="/login" className="px-3 py-1.5 font-medium text-slate-300 hover:text-amber-300">
                                        Log in
                                    </Link>
                                    <Link
                                        href="/register"
                                        className="rounded-md border border-amber-500/40 bg-black/30 px-4 py-1.5 font-semibold text-amber-100 backdrop-blur hover:bg-amber-500/10"
                                    >
                                        Register
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                {/* Hero */}
                <section className="relative isolate flex min-h-[92vh] items-center justify-center overflow-hidden px-5 pb-24 pt-28">
                    <img
                        src={`${IMG}/skyline.jpg`}
                        alt=""
                        className="absolute inset-0 -z-20 h-full w-full object-cover object-bottom opacity-70"
                    />
                    <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#07080d]/80 via-[#07080d]/40 to-[#07080d]" />
                    <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_35%,rgba(251,146,60,0.18),transparent_60%)]" />

                    <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
                        <div className="relative asc-rise">
                            <div className="asc-glow absolute left-1/2 top-1/2 -z-10 h-[120%] w-[120%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/25 blur-3xl" />
                            <img
                                src={`${IMG}/logo.png`}
                                alt="Ascendancy"
                                className="asc-float w-[min(520px,82vw)] drop-shadow-[0_10px_40px_rgba(251,146,60,0.45)]"
                            />
                        </div>

                        <p className="asc-rise asc-d1 mt-8 text-xs font-semibold uppercase tracking-[0.4em] text-amber-500">
                            A persistent society simulation
                        </p>
                        <h1 className="asc-rise asc-d1 mt-4 text-balance text-3xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
                            Everyone starts somewhere.
                            <span className="block bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                                Only a few ascend.
                            </span>
                        </h1>
                        <p className="asc-rise asc-d2 mt-5 max-w-xl text-pretty text-base text-slate-300 sm:text-lg">
                            Build a life, run businesses, command a faction and fight for the city. The world keeps going while you are away.
                        </p>

                        <div className="asc-rise asc-d3 mt-9">
                            <Ctas signedIn={signedIn} />
                        </div>
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#07080d] to-transparent" />
                </section>

                {/* Systems strip */}
                <section className="relative -mt-10 px-5">
                    <div className="mx-auto grid max-w-5xl grid-cols-4 gap-3 rounded-2xl border border-amber-500/20 bg-white/[0.03] p-4 backdrop-blur sm:grid-cols-8">
                        {SYSTEMS.map((s) => (
                            <div
                                key={s.label}
                                className="group flex flex-col items-center gap-2 rounded-xl p-2 transition hover:bg-amber-500/10"
                            >
                                <img
                                    src={`${IMG}/${s.icon}`}
                                    alt=""
                                    loading="lazy"
                                    className="h-10 w-10 object-contain transition group-hover:scale-110 sm:h-12 sm:w-12"
                                />
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-amber-300">
                                    {s.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Features */}
                <section className="mx-auto max-w-7xl px-5 py-24">
                    <SectionHeading
                        eyebrow="Your road to power"
                        title="Four ways to rise"
                        sub="Every system feeds the next. Work funds your business, your business funds your faction, your faction takes the city."
                    />

                    <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {FEATURES.map((f) => (
                            <article
                                key={f.title}
                                className="group relative overflow-hidden rounded-2xl border border-amber-500/20 bg-[#0c0e16] transition duration-300 hover:-translate-y-1 hover:border-amber-400/60 hover:shadow-[0_20px_50px_-20px_rgba(251,146,60,0.5)]"
                            >
                                <div className="relative h-40 overflow-hidden">
                                    <img
                                        src={`${IMG}/${f.art}`}
                                        alt=""
                                        loading="lazy"
                                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e16] via-[#0c0e16]/20 to-transparent" />
                                    <span className="absolute left-4 top-4 rounded-full border border-amber-400/40 bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-300 backdrop-blur">
                                        {f.tag}
                                    </span>
                                </div>
                                <div className="p-5">
                                    <h3 className="text-xl font-bold tracking-wide text-white">{f.title}</h3>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
                                </div>
                                <div className="absolute bottom-0 left-0 h-0.5 w-0 bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500 group-hover:w-full" />
                            </article>
                        ))}
                    </div>
                </section>

                {/* How it works */}
                <section className="relative overflow-hidden border-y border-amber-500/10 bg-gradient-to-b from-[#0a0b12] to-[#07080d] px-5 py-24">
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(251,146,60,0.08),transparent_60%)]" />
                    <div className="relative mx-auto max-w-5xl">
                        <SectionHeading eyebrow="Getting started" title="Three steps to the city" />

                        <ol className="mt-14 grid gap-6 md:grid-cols-3">
                            {STEPS.map((s) => (
                                <li
                                    key={s.n}
                                    className="relative rounded-2xl border border-amber-500/15 bg-white/[0.02] p-6 transition hover:border-amber-400/40"
                                >
                                    <span className="bg-gradient-to-b from-amber-300 to-orange-600 bg-clip-text text-5xl font-black text-transparent">
                                        {s.n}
                                    </span>
                                    <h3 className="mt-3 text-lg font-bold text-white">{s.title}</h3>
                                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{s.body}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                {/* Closing CTA */}
                <section className="relative isolate overflow-hidden px-5 py-28">
                    <img src={`${IMG}/office.jpg`} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-40" />
                    <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#07080d] via-[#07080d]/60 to-[#07080d]" />

                    <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
                        <img src={`${IMG}/trophy.png`} alt="" loading="lazy" className="h-20 w-20 object-contain drop-shadow-[0_0_24px_rgba(251,146,60,0.6)]" />
                        <h2 className="mt-6 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                            The city is already moving.
                        </h2>
                        <p className="mt-3 text-slate-300">Claim your place before someone else takes it.</p>
                        <div className="mt-8">
                            <Ctas signedIn={signedIn} />
                        </div>
                    </div>
                </section>

                {/* Footer */}
                <footer className="border-t border-amber-500/10 px-5 py-8">
                    <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-xs text-slate-500 sm:flex-row">
                        <div className="flex items-center gap-2">
                            <img src={`${IMG}/crest.png`} alt="" className="h-6 w-auto opacity-80" />
                            <span className="font-semibold uppercase tracking-[0.25em] text-amber-600">Ascendancy</span>
                        </div>
                        <p>© {new Date().getFullYear()} Ascendancy. All rights reserved.</p>
                    </div>
                </footer>
            </div>
        </>
    );
}