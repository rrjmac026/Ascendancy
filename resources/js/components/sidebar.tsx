import { Link, router, usePage } from '@inertiajs/react';
import EnergyBar from '@/components/energy-bar';
import { formatMoney } from '@/lib/format';

/** Optional shared player data from HandleInertiaRequests */
export type SidebarPlayer = {
    name: string;
    energy: number;
    max_energy: number;
    available: number;
};

type Item = {
    href: string;
    label: string;
    /** file name in public/images/ui, without .png */
    img?: string;
    /** fallback when there is no image */
    emoji?: string;
};

type ComingSoonItem = {
    label: string;
    emoji: string;
    phase: number;
};

type Props = {
    open: boolean;
    onClose: () => void;
};

type PageProps = {
    player?: SidebarPlayer | null;
    auth: {
        user: {
            name: string;
            is_admin?: boolean;
        } | null;
    };
};

const GROUPS: { title: string; items: Item[] }[] = [
    {
        title: 'Home',
        items: [
            { href: '/menu', label: 'Town Map', img: 'home' },
            { href: '/dashboard', label: 'Dashboard', img: 'stats' },
        ],
    },
    {
        title: 'Life',
        items: [
            { href: '/jobs', label: 'Jobs', img: 'jobs' },
            { href: '/activities', label: 'Activities', img: 'trophy' },
        ],
    },
    {
        title: 'My Stuff',
        items: [
            { href: '/wallet', label: 'Wallet', img: 'wallet' },
            { href: '/inventory', label: 'Backpack', img: 'backpack' },
            { href: '/properties', label: 'My Properties', img: 'properties' },
            { href: '/businesses', label: 'My Businesses', img: 'properties' },
        ],
    },
    {
        title: 'Society',
        items: [
            { href: '/factions', label: 'My Faction', img: 'faction' },
            { href: '/conflicts', label: 'My Conflicts', img: 'conflicts' },
            { href: '/crime', label: 'Crime & Justice', emoji: '🚔' },
        ],
    },
];

const SOON: ComingSoonItem[] = [
    { label: 'Politics', emoji: '🏛️', phase: 7 },
];

function NavIcon({ img, emoji }: { img?: string; emoji?: string }) {
    return (
        <span className="grid size-9 flex-none place-items-center">
            {img ? (
                <img
                    src={`/images/ui/${img}.png`}
                    alt=""
                    draggable={false}
                    className="size-8 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] transition group-hover:scale-110"
                />
            ) : (
                <span className="text-xl">{emoji}</span>
            )}
        </span>
    );
}

export default function Sidebar({ open, onClose }: Props) {
    const { url, props } = usePage<PageProps>();

    const player = props.player ?? null;
    const user = props.auth.user;

    const isActive = (href: string) => url === href || url.startsWith(`${href}/`) || url.startsWith(`${href}?`);

    return (
        <>
            {/* Mobile overlay */}
            {open && <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={onClose} />}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-hidden border-r-2 border-amber-500/40 bg-gradient-to-b from-[#120d06] via-slate-950 to-slate-950 shadow-[4px_0_30px_-10px_rgba(251,191,36,0.35)] transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:flex-none lg:translate-x-0 ${
                    open ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                {/* skyline at the bottom, behind everything */}
                <img
                    src="/images/ui/skyline.jpg"
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-40 w-full object-cover object-center opacity-50 [mask-image:linear-gradient(to_top,black_30%,transparent)]"
                />

                <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
                    {/* Brand */}
                    <div className="flex items-center justify-between">
                        <Link href="/dashboard" onClick={onClose} className="mx-auto block" aria-label="Ascendancy">
                            <img src="/images/ui/logo.png" alt="Ascendancy" draggable={false} className="h-20 w-auto drop-shadow-[0_0_14px_rgba(251,191,36,0.35)]" />
                        </Link>

                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close menu"
                            className="absolute right-3 top-3 size-8 rounded-lg border border-white/10 text-slate-400 lg:hidden"
                        >
                            ✕
                        </button>
                    </div>

                    {/* Player Card */}
                    {player && (
                        <div className="mx-1 mb-4 mt-3 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-3 shadow-[inset_0_1px_0_rgba(251,191,36,0.15)]">
                            <div className="flex items-center gap-3">
                                <div className="grid size-11 flex-none place-items-center rounded-full border-2 border-amber-400 bg-slate-800 text-sm font-bold text-amber-300 shadow-[0_0_14px_-2px_#fbbf24]">
                                    {player.name.slice(0, 2).toUpperCase()}
                                </div>

                                <div className="min-w-0">
                                    <p className="truncate font-semibold leading-tight">{player.name}</p>
                                    <p className="font-mono text-sm font-bold text-amber-400">{formatMoney(player.available)}</p>
                                </div>
                            </div>

                            <EnergyBar energy={player.energy} max={player.max_energy} className="mt-3" />
                        </div>
                    )}

                    {/* Navigation */}
                    <nav className="flex flex-1 flex-col gap-4 px-1" aria-label="Main menu">
                        {GROUPS.map((group) => (
                            <div key={group.title}>
                                <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-200/50">{group.title}</p>

                                <div className="space-y-0.5">
                                    {group.items.map((item) => {
                                        const active = isActive(item.href);

                                        return (
                                            <Link
                                                key={item.href + item.label}
                                                href={item.href}
                                                onClick={onClose}
                                                aria-current={active ? 'page' : undefined}
                                                className={`group relative flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold transition ${
                                                    active
                                                        ? 'bg-gradient-to-r from-amber-400/25 to-amber-400/5 text-amber-200 ring-1 ring-amber-400/50 shadow-[0_0_20px_-6px_#fbbf24]'
                                                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                                }`}
                                            >
                                                {active && <span className="absolute -left-3 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r bg-amber-400 shadow-[0_0_12px_#fbbf24]" />}
                                                <NavIcon img={item.img} emoji={item.emoji} />
                                                {item.label}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}

                        {user?.is_admin && (
                            <div>
                                <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-200/50">Admin</p>

                                <div className="space-y-0.5">
                                    {[
                                        { href: '/admin', label: 'Admin tools', exact: true },
                                        { href: '/admin/settings', label: 'Game settings', exact: false },
                                        { href: '/admin/audit', label: 'Audit log', exact: false },
                                        { href: '/admin/players', label: 'Players', exact: false },
                                        { href: '/admin/live', label: 'Live players', exact: false },
                                        { href: '/admin/logs', label: 'Activity logs', exact: false },
                                    ].map((item) => {
                                        const active = item.exact ? url === item.href || url.startsWith(`${item.href}?`) : isActive(item.href);

                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                onClick={onClose}
                                                aria-current={active ? 'page' : undefined}
                                                className={`group relative flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold transition ${
                                                    active
                                                        ? 'bg-gradient-to-r from-amber-400/25 to-amber-400/5 text-amber-200 ring-1 ring-amber-400/50 shadow-[0_0_20px_-6px_#fbbf24]'
                                                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                                }`}
                                            >
                                                {active && <span className="absolute -left-3 top-1/2 h-7 w-1 -translate-y-1/2 rounded-r bg-amber-400 shadow-[0_0_12px_#fbbf24]" />}
                                               <NavIcon emoji={item.href === '/admin' ? '🛠️' : item.href === '/admin/audit' ? '📜' : item.href === '/admin/players' ? '👥' : item.href === '/admin/live' ? '📡' : item.href === '/admin/logs' ? '🗂️' : '⚙️'} />
                                                {item.label}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Coming Soon */}
                        <div>
                            <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-600">Coming later</p>

                            <div className="space-y-0.5">
                                {SOON.map((item) => (
                                    <div
                                        key={item.label}
                                        title={`Opens in roadmap phase ${item.phase}`}
                                        className="flex cursor-not-allowed items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-slate-500"
                                    >
                                        <span className="grid size-9 flex-none place-items-center text-xl grayscale">{item.emoji}</span>
                                        {item.label}
                                        <span className="ml-auto text-xs">🚧</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </nav>

                    {/* User Footer */}
                     <div className="sticky bottom-0 mt-4 flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-slate-950/95 p-2.5 backdrop-blur">
                        <div className="grid size-9 flex-none place-items-center rounded-full border-2 border-amber-400/70 bg-slate-800 text-xs font-bold text-amber-300">
                            {(user?.name ?? 'G').slice(0, 2).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold leading-tight text-slate-100">{user?.name ?? 'Guest'}</p>
                            <p className="text-[11px] uppercase tracking-wider text-slate-500">Signed in</p>
                        </div>

                        {user && (
                            <button
                                type="button"
                                onClick={() => router.post('/logout')}
                                title="Log out"
                                aria-label="Log out"
                                className="grid size-9 flex-none place-items-center rounded-lg border border-white/10 text-slate-400 transition hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-400"
                            >
                                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                    <path d="M16 17l5-5-5-5" />
                                    <path d="M21 12H9" />
                                </svg>
                            </button>
                        )}
                    </div>
                </div>
            </aside>
        </>
    );
}