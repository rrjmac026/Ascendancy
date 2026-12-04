import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import GameLayout from '@/layouts/game-layout';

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
function Row({ s, reason }: { s: Setting; reason: string }) {
    const [value, setValue] = useState(String(s.value));
    const [busy, setBusy] = useState(false);
    const dirty = value !== String(s.value);
    

    function save() {
        router.post('/admin/settings', { key: s.key, value, reason }, { preserveScroll: true, onStart: () => setBusy(true), onFinish: () => setBusy(false) });
    }

    function reset() {
        router.post('/admin/settings/reset', { key: s.key, reason }, {
            preserveScroll: true,
            onSuccess: () => setValue(String(s.default)),
        });
    }

    return (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-white/5 bg-black/40 px-4 py-3">
            <div className="min-w-0 flex-1 basis-56">
                <p className="text-sm font-semibold text-slate-100">
                    {s.label}
                    {s.overridden && <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">custom</span>}
                </p>
                <p className="text-xs text-slate-500">
                    {s.key} · default {s.default} · {s.min}–{s.max}
                    {s.hint && ` · ${s.hint}`}
                </p>
            </div>

            <input
                type="number"
                step={s.type === 'float' ? '0.01' : '1'}
                min={s.min}
                max={s.max}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-32 rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 font-mono text-sm text-amber-300 focus:border-amber-400 focus:outline-none"
            />

            <button
                type="button"
                onClick={save}
                disabled={!dirty || busy}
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

export default function AdminSettings({ settings }: { settings: Setting[] }) {
    const [reason, setReason] = useState('');
    const groups = settings.reduce<Record<string, Setting[]>>((acc, s) => {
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

            <div className="space-y-8">
                <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={500}
                    placeholder="Reason for the change (optional, saved in the audit log)"
                    className="mb-6 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                />
                {Object.entries(groups).map(([group, rows]) => (
                    <section key={group}>
                        <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">{group}</h2>
                        <div className="space-y-2">
                            {rows.map((s) => (
                                     <Row key={`${s.key}:${s.value}`} s={s} reason={reason} />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </GameLayout>
    );
}