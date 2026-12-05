import { Head, router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import TownMap, { phaseOf, TOWN_PINS, type Pin } from '@/components/town-map';
import { formatMoney } from '@/lib/format';
import type { ActiveConflict, Character, DotCounts, MapDistrict, MapLocation, PropertyMe, Wallet } from '@/types/game';
import PropertyModal from '@/components/property-modal';

type Props = {
    character: Character;
    wallet: Wallet;
    districts: MapDistrict[];
    locations: MapLocation[]; // overrides pin label/position/open state when a pin's slug matches
    dots: DotCounts;
    active_conflicts: ActiveConflict[];
    property_me: PropertyMe;
};

const SHORTCUTS = [
    { href: '/dashboard', icon: '📊', label: 'Dashboard' },
    { href: '/inventory', icon: '🎒', label: 'Backpack' },
    { href: '/jobs', icon: '💼', label: 'Jobs' },
    { href: '/wallet', icon: '🏦', label: 'Wallet' },
    { href: '/shops', icon: '🛒', label: 'Shops' },
    { href: '/market', icon: '🏪', label: 'Market' },
    { href: '/businesses?scope=all', icon: '🏢', label: 'Businesses' },
    { href: '/properties?scope=all', icon: '🏗️', label: 'Properties' },
    { href: '/factions?scope=all', icon: '🏴', label: 'Factions' },
    { href: '/conflicts?scope=all', icon: '⚔️', label: 'Conflicts' },
];

type Shared = { flash?: { status: string | null; error?: string | null }; errors?: Record<string, string> };
type Toast = { msg: string; bad?: boolean };

const PHASE_ICON = { dawn: '🌅', day: '☀️', dusk: '🌇', night: '🌙' } as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The Menu is the town map (route: /menu). It does not use GameLayout:
 * the map pins are the navigation, and the HUD replaces the top bar.
 * The plain player dashboard still lives at /dashboard.
 */
export default function Menu({ character, wallet, districts, locations, dots, active_conflicts, property_me }: Props) {
    const { flash, errors } = usePage<Shared>().props;
    const [now, setNow] = useState(() => new Date());
    const [leaving, setLeaving] = useState(false);
    const [apartment, setApartment] = useState(false);
    const [toast, setToast] = useState<Toast | null>(
        errors?.game ? { msg: errors.game, bad: true } : flash?.status ? { msg: flash.status } : null,
    );

    const [selected, setSelected] = useState<string | null>(null);
    const [clear, setClear] = useState(false);

    // Show the result of a purchase (or its error) when the page comes back.
    useEffect(() => {
        if (errors?.game) setToast({ msg: errors.game, bad: true });
        else if (flash?.error) setToast({ msg: flash.error, bad: true });
        else if (flash?.status) setToast({ msg: flash.status });
    }, [flash?.status, flash?.error, errors?.game]);

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 30_000);
        return () => clearInterval(id);
    }, []);
    useEffect(() => {
        if (!toast) return;
        const id = setTimeout(() => setToast(null), 3000);
        return () => clearTimeout(id);
    }, [toast]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setApartment(false);
                setSelected(null);
            }
        };
        addEventListener('keydown', onKey);
        return () => removeEventListener('keydown', onKey);
    }, []);

    const phase = phaseOf(now.getHours());
    const energyPct = character.max_energy > 0 ? Math.min(1, character.energy / character.max_energy) : 0;
    const segs = Math.round(energyPct * 10);
    const stats = Object.entries(character.stats ?? {});

    // Presentation (icon, size, link) comes from TOWN_PINS; the database owns position, name and open state.
    const pins = useMemo<Pin[]>(
        () =>
            TOWN_PINS.map((pin) => {
                const loc = pin.slug ? locations.find((l) => l.slug === pin.slug) : undefined;
                if (!loc) return pin;
                return {
                    ...pin,
                    label: loc.name,
                    x: loc.map_x ?? pin.x,
                    y: loc.map_y ?? pin.y,
                    closed: !loc.is_open,
                    badge: pin.id === 'home' && (loc.capacity ?? 1) > 1 ? `👥 ${loc.residents ?? 0}/${loc.capacity}` : undefined,
                };
            }),
        [locations],
    );

    const homePin = pins.find((p) => p.id === 'home');
    const focus = homePin ? { x: homePin.x, y: homePin.y } : undefined;

    // Buildings for sale / owned become markers. Ones that already have a hand-made pin (gym, bank...) are skipped.
    const properties = useMemo(() => {
        const pinned = new Set(TOWN_PINS.map((p) => p.slug).filter(Boolean));
        return locations.filter(
            (l) => !pinned.has(l.slug) && !l.is_my_home && l.map_x != null && l.map_y != null && (l.price != null || l.owner_name),
        );
    }, [locations]);
    const selectedLoc = selected ? locations.find((l) => l.slug === selected) : undefined;

    const go = useCallback((href: string) => {
        setLeaving(true);
        setTimeout(() => router.visit(href), 280); // fade out, then go
    }, []);

    const onPin = useCallback(
        (pin: Pin) => {
            if (pin.locked) return setToast({ msg: `🚧 ${pin.label} opens in roadmap phase ${pin.locked}` });
            if (pin.closed) return setToast({ msg: `${pin.label} is closed right now`, bad: true });
            if (!pin.href) return setApartment(true);
            go(pin.href);
        },
        [go],
    );

    return (
        <>
            <Head title="Port Meridian" />
            <div className="fixed inset-0 z-40 bg-slate-950 text-white">
                <TownMap
                    pins={pins}
                    phase={phase}
                    onPin={onPin}
                    focus={focus}
                    districts={districts}
                    dots={dots}
                    conflicts={active_conflicts}
                    onWatch={(c) => go(`/conflicts/${c.id}/battle?scope=all`)}
                    properties={properties}
                    onProperty={(l) => setSelected(l.slug)}
                    hideLegend={clear}
                />

                {/* player HUD: just the avatar until you hover it */}
                {!clear && (
                    <header className="group absolute left-3 top-3 z-10 flex items-center rounded-full border border-white/15 bg-slate-950/80 p-2 backdrop-blur transition-all duration-300 hover:rounded-r-2xl focus-within:rounded-r-2xl">
                        <button
                            type="button"
                            onClick={() => setApartment(true)}
                            aria-label="Open my apartment"
                            className="grid size-16 shrink-0 place-items-center rounded-full border-4 border-amber-400 bg-slate-800 text-xl font-bold text-amber-300"
                        >
                            {character.name.slice(0, 2).toUpperCase()}
                        </button>
                        <div className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 group-hover:max-w-72 group-hover:opacity-100 group-focus-within:max-w-72 group-focus-within:opacity-100">
                            <div className="min-w-44 pl-3 pr-3">
                                <p className="text-lg font-bold leading-tight">{character.name}</p>
                                <p className="text-xs text-slate-400">
                                    {[character.district?.name, character.city?.name].filter(Boolean).join(', ')}
                                </p>
                                <div className="mt-1.5 flex items-center gap-2" title={`Energy ${character.energy} / ${character.max_energy}`}>
                                    <span className="text-sm">⚡</span>
                                    <div className="flex flex-1 gap-0.5">
                                        {Array.from({ length: 10 }, (_, i) => (
                                            <i key={i} className={`h-3 flex-1 rounded-sm ${i < segs ? 'bg-amber-400 shadow-[0_0_8px_#ffa90a]' : 'bg-slate-700'}`} />
                                        ))}
                                    </div>
                                </div>
                                <p className="mt-1 font-mono text-sm font-bold text-amber-400">{formatMoney(wallet.available)}</p>
                            </div>
                        </div>
                    </header>
                )}

                {/* clock + shortcuts + log out */}
                {!clear && (
                    <div className="absolute right-3 top-3 z-10 flex max-w-[calc(100vw-6rem)] flex-wrap items-center justify-end gap-2">
                        <div className="rounded-2xl border border-white/15 bg-slate-950/80 px-4 py-2 text-right backdrop-blur">
                            <p className="text-xl font-bold leading-none">
                                {PHASE_ICON[phase]} {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                            <p className="text-xs text-slate-400">{cap(phase)} in Port Meridian</p>
                        </div>
                        {SHORTCUTS.map((s) => (
                            <button
                                key={s.href}
                                type="button"
                                onClick={() => go(s.href)}
                                aria-label={s.label}
                                title={s.label}
                                className="rounded-2xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xl hover:border-amber-400"
                            >
                                {s.icon}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="rounded-2xl border border-white/15 bg-slate-950/80 px-4 py-3 text-sm hover:border-amber-400"
                        >
                            Log out
                        </button>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setClear((c) => !c)}
                    aria-label={clear ? 'Show interface' : 'Clear view'}
                    title={clear ? 'Show interface' : 'Clear view'}
                    className="absolute bottom-40 right-3 z-10 rounded-xl border border-white/15 bg-slate-950/85 px-4 py-2 text-lg shadow-lg backdrop-blur hover:bg-amber-400"
                >
                    {clear ? '👁️' : '🙈'}
                </button>

                {toast && (
                    <div
                        role="status"
                        className={`absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-xl border bg-slate-950/95 px-5 py-2 text-sm ${toast.bad ? 'border-red-500 text-red-200' : 'border-amber-400'}`}
                    >
                        {toast.msg}
                    </div>
                )}

                {/* apartment: stats */}
                {apartment && (
                    <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setApartment(false)}>
                        <div
                            role="dialog"
                            aria-modal="true"
                            className="w-full max-w-xl rounded-2xl border-2 border-amber-400 bg-slate-900 p-5 shadow-[0_0_50px_-10px_#ffa90a]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-start justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold text-amber-400">🏠 My Apartment</h2>
                                    <p className="text-sm italic text-slate-400">“Home sweet home. Nobody is watching.”</p>
                                </div>
                                <button type="button" onClick={() => setApartment(false)} aria-label="Close" className="size-9 rounded-lg border border-white/15 hover:border-amber-400">
                                    ✕
                                </button>
                            </div>
                            <p className="mt-3 text-xs text-slate-500">Status: {character.status}</p>
                            <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
                                {stats.map(([key, value]) => (
                                    <div key={key} className="rounded-xl border border-white/10 bg-slate-950 p-3 text-center">
                                        <dt className="text-xs capitalize text-slate-400">{key}</dt>
                                        <dd className="font-mono text-3xl font-bold text-amber-400">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                            {wallet.reserved > 0 && <p className="mt-4 text-xs text-slate-500">{formatMoney(wallet.reserved)} reserved</p>}
                            <button type="button" onClick={() => go('/inventory')} className="mt-4 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:brightness-110">
                                🎒 Open backpack
                            </button>
                        </div>
                    </div>
                )}
               {selectedLoc && (
                    <PropertyModal
                        location={selectedLoc}
                        me={property_me}
                        district={districts.find((d) => d.slug === selectedLoc.district_slug)}
                        war={active_conflicts.find((c) => c.district_slug === selectedLoc.district_slug)}
                        onWatch={(c) => go(`/conflicts/${c.id}/battle?scope=all`)}
                        onClose={() => setSelected(null)}
                    />
                )}
                {/* scene change fade */}
                <div className={`pointer-events-none absolute inset-0 z-50 bg-black transition-opacity duration-300 ${leaving ? 'opacity-100' : 'opacity-0'}`} />
            </div>
        </>
    );
}