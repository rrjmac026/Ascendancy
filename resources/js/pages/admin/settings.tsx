import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import GameLayout from '@/layouts/game-layout';
import { formatMoney } from '@/lib/format';

type Setting = {
    key: string;
    label: string;
    group: string;
    type: 'int' | 'float';
    min: number;
    max: number;
    hint: string | null;
    default: number;
    value: number;
    overridden: boolean;
};

const isMoney = (s: Setting) => !!s.hint?.includes('minor units');

/** "Pickpocket a tourist: jail (minutes)" -> { section: "Pickpocket a tourist", title: "Jail", unit: "min" } */
function describe(s: Setting) {
    let label = s.label;
    let section = '';

    if (s.key.startsWith('crime.crimes.') && label.includes(': ')) {
        [section, label] = label.split(/: (.*)/s);
    }

    let unit = '';
    const m = label.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    if (m) {
        label = m[1];
        unit = m[2] === 'minutes' ? 'min' : m[2] === 'seconds' ? 'sec' : m[2];
    }

    if (/energy/i.test(label) && !unit) unit = 'energy';
    if (/^(min|max) reward$/i.test(label)) label = `${label.split(' ')[0]} reward`;

    return { section, title: label.charAt(0).toUpperCase() + label.slice(1), unit };
}

function Row({ s, title, unit, reason }: { s: Setting; title: string; unit: string; reason: string }) {
    const [value, setValue] = useState(String(s.value));
    const [busy, setBusy] = useState(false);
    const dirty = value !== String(s.value);
    const money = isMoney(s);
    const n = Number(value);
    const outOfRange = value === '' || !Number.isFinite(n) || n < s.min || n > s.max;

    function save() {
        router.post('/admin/settings', { key: s.key, value, reason }, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    }

    function reset() {
        router.post('/admin/settings/reset', { key: s.key, reason }, { preserveScroll: true, onSuccess: () => setValue(String(s.default)) });
    }

    return (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3" title={s.key}>
            <div className="min-w-0 flex-1 basis-44">
                <p className="text-sm font-semibold text-slate-100">
                    {title}
                    {s.overridden && <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">custom</span>}
                </p>
                <p className="text-xs text-slate-500">
                    Default {money ? formatMoney(s.default) : `${s.default}${unit ? ` ${unit}` : ''}`}
                    {' · '}
                    {money ? `${formatMoney(s.min)} – ${formatMoney(s.max)}` : `${s.min} – ${s.max}`}
                </p>
                {s.hint && !money && <p className="text-xs text-slate-600">{s.hint}</p>}
            </div>

            <div className="flex flex-col items-end gap-0.5">
                <div className="relative">
                    <input
                        type="number"
                        step={s.type === 'float' ? '0.01' : '1'}
                        min={s.min}
                        max={s.max}
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        aria-label={title}
                        className={`w-36 rounded-lg border bg-slate-950 py-1.5 pl-3 font-mono text-sm text-amber-300 focus:outline-none ${unit ? 'pr-12' : 'pr-3'} ${
                            outOfRange ? 'border-red-500/70' : 'border-white/15 focus:border-amber-400'
                        }`}
                    />
                    {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">{unit}</span>}
                </div>
                {money && <span className="font-mono text-xs text-emerald-300/80">= {Number.isFinite(n) ? formatMoney(n) : '—'}</span>}
            </div>

            <button
                type="button"
                onClick={save}
                disabled={!dirty || busy || outOfRange}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-30"
            >
                Save
            </button>

            <button
                type="button"
                onClick={reset}
                disabled={!s.overridden}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-slate-300 transition hover:border-red-500/60 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-30"
            >
                Reset
            </button>
        </div>
    );
}

/** A card of rows, optionally with its own heading (one per crime). */
function Card({ heading, rows, reason }: { heading?: string; rows: Setting[]; reason: string }) {
    return (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
            {heading && <div className="border-b border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-amber-200">{heading}</div>}
            <div className="divide-y divide-white/5">
                {rows.map((s) => {
                    const d = describe(s);
                    return <Row key={`${s.key}:${s.value}`} s={s} title={d.title} unit={d.unit} reason={reason} />;
                })}
            </div>
        </div>
    );
}

export default function AdminSettings({ settings }: { settings: Setting[] }) {
    const [reason, setReason] = useState('');
    const [query, setQuery] = useState('');

    const q = query.trim().toLowerCase();
    const visible = q ? settings.filter((s) => `${s.label} ${s.key} ${s.group}`.toLowerCase().includes(q)) : settings;

    const groups = visible.reduce<Record<string, Setting[]>>((acc, s) => {
        (acc[s.group] ??= []).push(s);
        return acc;
    }, {});

    return (
        <GameLayout title="Game settings">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">Game settings</h1>
                    <p className="text-sm text-slate-400">Overrides the defaults in config/ascendancy.php. Reset removes the override.</p>
                </div>
                <Link href="/admin" className="text-sm text-amber-400 hover:underline">
                    ← Back to admin
                </Link>
            </div>

            <div className="mb-6 space-y-2">
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                    ⚠️ Changes apply to wars that <b>resolve after you save</b>. Wars already running will use the new values.
                </div>
                {(() => {
                    const f = settings.find((s) => s.key === 'conflict.prize_faction_percent')?.value ?? 0;
                    const l = settings.find((s) => s.key === 'conflict.prize_leader_percent')?.value ?? 0;
                    return (
                        <p className="text-xs text-slate-400">
                            War prize split: Faction <b className="text-amber-300">{f}%</b> · Leader <b className="text-amber-300">{l}%</b> · Members{' '}
                            <b className="text-emerald-300">{Math.max(0, 100 - f - l)}%</b> (the rest)
                        </p>
                    );
                })()}
            </div>

            <div className="sticky top-0 z-10 -mx-1 mb-6 grid gap-2 bg-[#07080d]/90 px-1 py-2 backdrop-blur sm:grid-cols-2">
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="🔍 Search settings (e.g. jail, bail, troop)"
                    className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                />
                <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={500}
                    placeholder="Reason for the change (optional, saved in the audit log)"
                    className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                />
            </div>

            {Object.keys(groups).length === 0 && <p className="text-sm text-slate-500">No settings match “{query}”.</p>}

            <div className="space-y-10">
                {Object.entries(groups).map(([group, rows]) => {
                    // Split a group into sub-cards when its rows belong to named sections (crimes).
                    const sections = new Map<string, Setting[]>();
                    rows.forEach((s) => {
                        const key = describe(s).section;
                        sections.set(key, [...(sections.get(key) ?? []), s]);
                    });
                    const named = [...sections.entries()].filter(([name]) => name !== '');
                    const general = sections.get('') ?? [];

                    return (
                        <section key={group}>
                            <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">{group}</h2>

                            {general.length > 0 && (
                                <div className={named.length ? 'mb-4' : ''}>
                                    <Card heading={named.length ? 'General' : undefined} rows={general} reason={reason} />
                                </div>
                            )}

                            {named.length > 0 && (
                                <div className="grid gap-4 xl:grid-cols-2">
                                    {named.map(([name, list]) => (
                                        <Card key={name} heading={name} rows={list} reason={reason} />
                                    ))}
                                </div>
                            )}
                        </section>
                    );
                })}
            </div>
        </GameLayout>
    );
}