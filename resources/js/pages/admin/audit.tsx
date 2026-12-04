import { Link } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';

type Log = {
    id: number;
    action: string;
    actor: string | null;
    reason: string;
    details: Record<string, unknown> | null;
    created_at: string | null;
};

type Props = { logs: Log[]; prev: string | null; next: string | null };

export default function AdminAudit({ logs, prev, next }: Props) {
    return (
        <GameLayout title="Audit log">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">Audit log</h1>
                    <p className="text-sm text-slate-400">Every staff action, newest first.</p>
                </div>
                <Link href="/admin" className="text-sm text-amber-400 hover:underline">
                    ← Back to admin
                </Link>
            </div>

            {logs.length === 0 && <p className="text-sm text-slate-400">Nothing logged yet.</p>}

            <ul className="space-y-2">
                {logs.map((l) => (
                    <li key={l.id} className="rounded-lg border border-white/5 bg-black/40 px-4 py-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-amber-300">{l.action}</span>
                            <span className="text-xs text-slate-500">
                                {l.actor ?? 'unknown'} · {l.created_at ? new Date(l.created_at).toLocaleString() : ''}
                            </span>
                        </div>
                        <p className="mt-1 text-slate-300">{l.reason}</p>
                        {l.details && (
                            <pre className="mt-2 overflow-x-auto rounded bg-slate-950 p-2 text-xs text-slate-400">
                                {JSON.stringify(l.details)}
                            </pre>
                        )}
                    </li>
                ))}
            </ul>

            <div className="mt-6 flex justify-between text-sm">
                {prev ? (
                    <Link href={prev} className="text-amber-400 hover:underline">← Newer</Link>
                ) : <span />}
                {next && <Link href={next} className="text-amber-400 hover:underline">Older →</Link>}
            </div>
        </GameLayout>
    );
}