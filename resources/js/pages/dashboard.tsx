import { Link } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';
import type { Character, Wallet } from '@/types/game';

type Income = { faction_name: string; total: number; hours: { hour: string; amount: number }[] };

const UI = '/images/ui';

/** Dark card with optional art fading in from the right and a gold corner flap. */
function Card({
    art,
    artPosition = 'right',
    tone = 'gold',
    className = '',
    children,
}: {
    art?: string;
    artPosition?: string;
    tone?: 'gold' | 'red';
    className?: string;
    children: ReactNode;
}) {
    const border = tone === 'red' ? 'border-red-700/50' : 'border-amber-500/25';
    const bg = tone === 'red' ? 'from-[#1a0b0e]' : 'from-[#0c0f19]';

    return (
        <section className={`relative overflow-hidden rounded-2xl border ${border} bg-[#0c0f19] shadow-lg shadow-black/40 ${className}`}>
            {art && (
                <img
                    src={`${UI}/${art}`}
                    alt=""
                    aria-hidden
                    className="absolute inset-y-0 right-0 h-full w-[75%] object-cover"
                    style={{ objectPosition: artPosition }}
                />
            )}
            {art && <div className={`absolute inset-0 bg-gradient-to-r ${bg} via-[#0c0f19]/80 to-transparent`} />}
            <div
                aria-hidden
                className="absolute left-0 top-0 size-9 bg-gradient-to-br from-amber-400 to-amber-700 opacity-90"
                style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
            />
            <div className="relative z-10 h-full p-6">{children}</div>
        </section>
    );
}

function CardTitle({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
    return (
        <div className="flex items-center gap-2.5">
            {icon}
            <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">{children}</h2>
        </div>
    );
}

function PillLink({ href, children }: { href: string; children: ReactNode }) {
    return (
        <Link
            href={href}
            className="inline-flex items-center gap-2 rounded-full border border-amber-500/70 bg-black/30 px-4 py-1.5 text-sm font-medium text-amber-300 transition hover:bg-amber-500/15"
        >
            {children}
            <span aria-hidden>→</span>
        </Link>
    );
}

function Icon({ src, size = 'size-8' }: { src: string; size?: string }) {
    return <img src={`${UI}/${src}`} alt="" aria-hidden className={`${size} object-contain`} />;
}

function SwordsIcon() {
    return (
        <svg viewBox="0 0 24 24" className="size-8 text-amber-400" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
            <path d="M13 19l6-6" />
            <path d="M16 16l4 4" />
            <path d="M19 21l2-2" />
            <path d="M9.5 6.5 21 18v3h-3L6.5 9.5" />
            <path d="M11 5 5 11" />
            <path d="M8 8 4 4" />
            <path d="M5 3 3 5" />
        </svg>
    );
}

function IncomeChart({ income }: { income: Income }) {
    const [hover, setHover] = useState<number | null>(null);

    const hours = income.hours;
    const n = hours.length;
    const max = Math.max(...hours.map((h) => h.amount), 1);
    const paid = hours.filter((h) => h.amount > 0).length;
    const best = Math.max(...hours.map((h) => h.amount));
    const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // chart space: x 0..W, y 0..H (top = max)
    const W = 600;
    const H = 200;
    const PAD = 12;
    const px = (i: number) => (i / (n - 1)) * W;
    const py = (v: number) => H - PAD - (v / max) * (H - PAD * 2);

    const line = hours.map((h, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(h.amount).toFixed(1)}`).join(' ');
    const area = `${line} L${W},${H} L0,${H} Z`;

    const active = hover !== null ? hours[hover] : null;
    const leftPct = (i: number) => `${(i / (n - 1)) * 100}%`;
    const topPct = (v: number) => `${(py(v) / H) * 100}%`;

    function onMove(e: React.PointerEvent<HTMLDivElement>) {
        const rect = e.currentTarget.getBoundingClientRect();
        const f = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        setHover(Math.round(f * (n - 1)));
    }

    // keep the tooltip inside the chart near the edges
    const tipShift = hover === null ? '' : hover < 4 ? 'translate-x-2' : hover > n - 5 ? '-translate-x-[calc(100%+0.5rem)]' : '-translate-x-1/2';

    return (
        <Card className="md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 pl-4">
                <div className="flex items-center gap-3">
                    <Icon src="stats.png" />
                    <div>
                        <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">District income</h2>
                        <p className="text-xs text-slate-500">{income.faction_name} treasury · last 24 hours</p>
                    </div>
                </div>
                <div className="text-right">
                    <p className="text-3xl font-bold text-amber-400">{formatMoney(income.total)}</p>
                    <p className="text-xs text-slate-500">earned in 24h</p>
                </div>
            </div>

            {income.total === 0 ? (
                <p className="mt-6 rounded-lg bg-black/40 p-4 text-center text-sm text-slate-400">
                    No payouts yet. Lead a district and the hourly income will show up here.
                </p>
            ) : (
                <>
                    <div className="mt-6 flex gap-2">
                        {/* y-axis labels */}
                        <div className="flex h-48 w-24 shrink-0 flex-col justify-between text-right font-mono text-[10px] text-slate-500">
                            {[1, 0.75, 0.5, 0.25, 0].map((f) => (
                                <span key={f}>{formatMoney(Math.round(max * f))}</span>
                            ))}
                        </div>

                        {/* plot */}
                        <div
                            className="relative h-48 flex-1 cursor-crosshair touch-none select-none"
                            onPointerMove={onMove}
                            onPointerDown={onMove}
                            onPointerLeave={() => setHover(null)}
                        >
                            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                                <defs>
                                    <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.4" />
                                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                                    </linearGradient>
                                </defs>
                                {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                                    <line
                                        key={f}
                                        x1={0}
                                        x2={W}
                                        y1={PAD + f * (H - PAD * 2)}
                                        y2={PAD + f * (H - PAD * 2)}
                                        stroke="#ffffff"
                                        strokeOpacity={0.07}
                                        strokeWidth={1}
                                        vectorEffect="non-scaling-stroke"
                                    />
                                ))}
                                <path d={area} fill="url(#incomeFill)" />
                                <path d={line} fill="none" stroke="#f59e0b" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                            </svg>

                            {/* a dot on every paid hour */}
                            {hours.map((h, i) =>
                                h.amount > 0 ? (
                                    <span
                                        key={h.hour}
                                        className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]"
                                        style={{ left: leftPct(i), top: topPct(h.amount) }}
                                    />
                                ) : null,
                            )}

                            {/* crosshair, active point and tooltip */}
                            {active && hover !== null && (
                                <>
                                    <span className="pointer-events-none absolute inset-y-0 w-px bg-white/25" style={{ left: leftPct(hover) }} />
                                    <span
                                        className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-amber-300 shadow-[0_0_12px_#fbbf24]"
                                        style={{ left: leftPct(hover), top: topPct(active.amount) }}
                                    />
                                    <div
                                        className={`pointer-events-none absolute -top-1 z-10 whitespace-nowrap rounded-lg border border-amber-500/30 bg-[#0c0f19]/95 px-3 py-2 text-xs shadow-xl ${tipShift}`}
                                        style={{ left: leftPct(hover) }}
                                    >
                                        <p className="text-slate-400">
                                            {new Date(active.hour).toLocaleDateString([], { weekday: 'short' })} · {time(active.hour)}
                                        </p>
                                        <p className="font-mono text-sm font-bold text-amber-400">{formatMoney(active.amount)}</p>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* x-axis */}
                    <div className="ml-[6.5rem] mt-1 flex text-[10px] text-slate-500">
                        {hours.map((h, i) => (
                            <span key={h.hour} className={`flex-1 text-center ${hover === i ? 'font-bold text-amber-300' : ''}`}>
                                {i % 6 === 0 || hover === i ? time(h.hour) : ''}
                            </span>
                        ))}
                    </div>

                    <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                        <div className="rounded-lg border border-white/5 bg-black/40 px-3 py-2">
                            <dt className="text-xs text-slate-400">Paid hours</dt>
                            <dd className="font-mono text-amber-400">{paid}/24</dd>
                        </div>
                        <div className="rounded-lg border border-white/5 bg-black/40 px-3 py-2">
                            <dt className="text-xs text-slate-400">Average per hour</dt>
                            <dd className="font-mono text-amber-400">{formatMoney(Math.round(income.total / 24))}</dd>
                        </div>
                        <div className="rounded-lg border border-white/5 bg-black/40 px-3 py-2">
                            <dt className="text-xs text-slate-400">Best hour</dt>
                            <dd className="font-mono text-amber-400">{formatMoney(best)}</dd>
                        </div>
                    </dl>
                </>
            )}
        </Card>
    );
}

type Props = {
    character: Character;
    wallet: Wallet;
    faction: { slug: string; name: string; rank: string | null } | null;
    wars: { id: number; attacker: string; defender: string; district: string; phase: string }[];
    job: { name: string; wage: number; location: string | null } | null;
    businesses: { slug: string; name: string; type_label: string }[];
    income: Income | null;
};

export default function Dashboard({ character, wallet, faction, wars, job, businesses, income }: Props) {
    const energyPercent = Math.round((character.energy / character.max_energy) * 100);
    const stats = Object.entries(character.stats ?? {});

    return (
        <GameLayout title="Dashboard">
            <div className="grid gap-5 md:grid-cols-2">
                {/* Player */}
                <Card art="skyline.jpg" className="min-h-[13rem]">
                    <div className="flex items-center gap-6 pl-3">
                        <div className="grid size-28 shrink-0 place-items-center rounded-full border-4 border-amber-500 bg-slate-900 shadow-[0_0_24px_rgba(245,158,11,0.35)]">
                            <svg viewBox="0 0 24 24" className="size-14 text-slate-400" fill="currentColor" aria-hidden>
                                <circle cx="12" cy="8" r="4" />
                                <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8z" />
                            </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                            <h1 className="truncate text-3xl font-bold">{character.name}</h1>
                            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-300">
                                <svg viewBox="0 0 24 24" className="size-4 text-amber-500" fill="currentColor" aria-hidden>
                                    <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z" />
                                </svg>
                                {character.district?.name}, {character.city?.name}
                            </p>
                            <p className="mt-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-400">
                                <span className="size-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                                Status: {character.status}
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 border-t border-white/10 pt-4">
                        <div className="flex items-center justify-between text-sm">
                            <span className="flex items-center gap-1.5 font-medium">
                                <span className="text-amber-400">⚡</span> Energy
                            </span>
                            <span className="text-slate-300">
                                {character.energy} / {character.max_energy}
                            </span>
                        </div>
                        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-800">
                            <div className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400" style={{ width: `${energyPercent}%` }} />
                        </div>
                    </div>
                </Card>

                {/* Wallet */}
                <Card art="coins.jpg" className="min-h-[13rem]">
                    <div className="pl-3">
                        <CardTitle icon={<Icon src="wallet.png" />}>Wallet</CardTitle>
                        <p className="mt-4 text-4xl font-bold text-amber-400 sm:text-5xl">{formatMoney(wallet.available)}</p>
                        {wallet.reserved > 0 && <p className="mt-1 text-xs text-slate-400">{formatMoney(wallet.reserved)} reserved</p>}
                        <div className="mt-5">
                            <PillLink href="/wallet">View transactions</PillLink>
                        </div>
                    </div>
                </Card>

                {/* Faction */}
                <Card art="bull.jpg" tone="red" className="min-h-[11rem]">
                    <div className="pl-3">
                        <CardTitle icon={<Icon src="faction.png" size="size-7" />}>Faction</CardTitle>
                        {faction ? (
                            <div className="mt-3 flex items-center gap-4">
                                <Icon src="crest.png" size="size-20" />
                                <div>
                                    <p className="text-2xl font-bold">{faction.name}</p>
                                    {faction.rank && <p className="text-sm text-slate-400">{faction.rank}</p>}
                                    <div className="mt-3">
                                        <PillLink href={`/factions/${faction.slug}`}>Open faction</PillLink>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-3">
                                <p className="text-lg text-slate-300">You are not in a faction.</p>
                                <div className="mt-4">
                                    <PillLink href="/factions?scope=all">Find one to join</PillLink>
                                </div>
                            </div>
                        )}
                    </div>
                </Card>

                {/* Wars */}
                <Card art="army.jpg" className="min-h-[11rem]">
                    <div className="pl-3">
                        <CardTitle icon={<SwordsIcon />}>My wars</CardTitle>
                        {wars.length === 0 ? (
                            <p className="mt-4 text-lg text-slate-300">Your faction is not at war.</p>
                        ) : (
                            <ul className="mt-3 space-y-2 text-sm">
                                {wars.map((w) => (
                                    <li key={w.id}>
                                        <Link href={`/conflicts/${w.id}`} className="font-semibold text-amber-400 hover:underline">
                                            {w.attacker} vs {w.defender}
                                        </Link>
                                        <span className="text-xs text-slate-400">
                                            {' '}
                                            · {w.district} · {w.phase}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </Card>

                {/* Job */}
                <Card art="office.jpg" artPosition="50% center" className="min-h-[10rem]">
                    <div className="pl-3">
                        <CardTitle icon={<Icon src="jobs.png" size="size-7" />}>Job</CardTitle>
                        {job ? (
                            <>
                                <p className="mt-3 text-xl font-bold">{job.name}</p>
                                <p className="text-xs text-slate-400">
                                    {formatMoney(job.wage)} per shift{job.location && ` · ${job.location}`}
                                </p>
                                <div className="mt-4">
                                    <PillLink href="/activities">Start a shift</PillLink>
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="mt-3 text-lg text-slate-300">You are unemployed.</p>
                                <div className="mt-4">
                                    <PillLink href="/jobs">Find a job</PillLink>
                                </div>
                            </>
                        )}
                    </div>
                </Card>

                {/* Businesses */}
                <Card art="city.jpg" className="min-h-[10rem]">
                    <div className="pl-3">
                        <CardTitle icon={<Icon src="properties.png" size="size-7" />}>Businesses</CardTitle>
                        {businesses.length === 0 ? (
                            <>
                                <p className="mt-3 text-lg text-slate-300">You do not own a business.</p>
                                <div className="mt-4">
                                    <PillLink href="/businesses">Start one</PillLink>
                                </div>
                            </>
                        ) : (
                            <ul className="mt-3 space-y-2 text-sm">
                                {businesses.map((b) => (
                                    <li key={b.slug}>
                                        <Link href={`/businesses/${b.slug}`} className="font-semibold text-amber-400 hover:underline">
                                            {b.name}
                                        </Link>
                                        <span className="text-xs text-slate-400"> · {b.type_label}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </Card>

                {income && <IncomeChart income={income} />}

                {/* Stats */}
                <Card className="md:col-span-2">
                    <div className="pl-3">
                        <CardTitle icon={<Icon src="trophy.png" size="size-7" />}>Stats</CardTitle>
                        <dl className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-5">
                            {stats.map(([key, value]) => (
                                <div key={key} className="rounded-lg border border-white/5 bg-black/40 px-3 py-2 text-sm">
                                    <dt className="capitalize text-slate-400">{key}</dt>
                                    <dd className="font-mono text-lg text-amber-400">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </Card>
            </div>
        </GameLayout>
    );
}