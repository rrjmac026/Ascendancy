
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
    icon: string;
};

type ComingSoonItem = {
    label: string;
    icon: string;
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
            { href: '/menu', label: 'Town Map', icon: '🗺️' },
            { href: '/dashboard', label: 'Dashboard', icon: '📊' },
        ],
    },
    {
        title: 'Life',
        items: [
            { href: '/jobs', label: 'Jobs', icon: '💼' },
            { href: '/activities', label: 'Activities', icon: '🏃' },
        ],
    },
    {
        title: 'Economy',
        items: [
            { href: '/shops', label: 'Shops', icon: '🛒' },
            { href: '/wallet', label: 'Wallet', icon: '💰' },
            { href: '/inventory', label: 'Backpack', icon: '🎒' },
            { href: '/properties', label: 'Properties', icon: '🏗️' },
            { href: '/businesses', label: 'Businesses', icon: '🏢' },
            { href: '/market', label: 'Market', icon: '🏪' },
        ],
    },
    {
        title: 'Society',
        items: [
            { href: '/factions', label: 'Factions', icon: '🏴' },
            { href: '/conflicts', label: 'Conflicts', icon: '⚔️' },
        ],
    },
];

const SOON: ComingSoonItem[] = [
    { label: 'Crime & Justice', icon: '🚔', phase: 5 },
    { label: 'Politics', icon: '🏛️', phase: 7 },
];

export default function Sidebar({ open, onClose }: Props) {
    const { url, props } = usePage<PageProps>();

    const player = props.player ?? null;
    const user = props.auth.user;

    const isActive = (href: string) =>
        url === href ||
        url.startsWith(`${href}/`) ||
        url.startsWith(`${href}?`);

    return (
        <>
            {/* Mobile overlay */}
            {open && (
                <div
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
                    onClick={onClose}
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-y-auto border-r border-white/10 bg-slate-950 p-3 transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:flex-none lg:translate-x-0 ${
                    open ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                {/* Brand */}
                <div className="flex items-center justify-between px-3 py-3">
                    <Link
                        href="/dashboard"
                        onClick={onClose}
                        className="text-lg font-bold tracking-[0.25em] text-amber-400"
                    >
                        ASCENDANCY
                    </Link>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close menu"
                        className="size-8 rounded-lg border border-white/10 text-slate-400 lg:hidden"
                    >
                        ✕
                    </button>
                </div>

                {/* Player Card */}
                {player && (
                    <div className="mx-1 mb-4 rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 to-slate-950 p-3">
                        <div className="flex items-center gap-3">
                            <div className="grid size-11 flex-none place-items-center rounded-full border-2 border-amber-400 bg-slate-800 text-sm font-bold text-amber-300">
                                {player.name.slice(0, 2).toUpperCase()}
                            </div>

                            <div className="min-w-0">
                                <p className="truncate font-semibold leading-tight">
                                    {player.name}
                                </p>

                                <p className="font-mono text-sm font-bold text-amber-400">
                                    {formatMoney(player.available)}
                                </p>
                            </div>
                        </div>

                        <EnergyBar
                            energy={player.energy}
                            max={player.max_energy}
                            className="mt-3"
                        />
                    </div>
                )}

                {/* Navigation */}
                <nav
                    className="flex flex-1 flex-col gap-5 px-1"
                    aria-label="Main menu"
                >
                    {GROUPS.map((group) => (
                        <div key={group.title}>
                            <p className="mb-1.5 px-3 text-xs font-medium text-slate-500">
                                {group.title}
                            </p>

                            <div className="space-y-1">
                                {group.items.map((item) => {
                                    const active = isActive(item.href);

                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={onClose}
                                            aria-current={
                                                active ? 'page' : undefined
                                            }
                                            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                                                active
                                                    ? 'bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/30'
                                                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                                            }`}
                                        >
                                            {active && (
                                                <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r bg-amber-400 shadow-[0_0_10px_#fbbf24]" />
                                            )}

                                            <span className="grid size-8 place-items-center rounded-lg bg-slate-800/80 text-lg transition group-hover:scale-110">
                                                {item.icon}
                                            </span>

                                            {item.label}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {props.auth.user?.is_admin && (
                        <Link
                            href="/admin"
                            onClick={onClose}
                            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/5"
                        >
                            <span className="grid size-8 place-items-center rounded-lg bg-slate-800/80 text-lg">
                                🛠️
                            </span>
                            Admin
                        </Link>
                    )}

                    {/* Coming Soon */}
                    <div>
                        <p className="mb-1.5 px-3 text-xs font-medium text-slate-500">
                            Coming later
                        </p>

                        <div className="space-y-1">
                            {SOON.map((item) => (
                                <div
                                    key={item.label}
                                    title={`Opens in roadmap phase ${item.phase}`}
                                    className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-500"
                                >
                                    <span className="grid size-8 place-items-center rounded-lg bg-slate-900 text-lg grayscale">
                                        {item.icon}
                                    </span>

                                    {item.label}

                                    <span className="ml-auto text-xs">
                                        🚧
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </nav>

                {/* User Footer */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 px-3 pt-3">
                    <span className="truncate text-sm text-slate-400">
                        {user?.name ?? 'Guest'}
                    </span>

                    {user && (
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
                        >
                            Log out
                        </button>
                    )}
                </div>
            </aside>
        </>
    );
}