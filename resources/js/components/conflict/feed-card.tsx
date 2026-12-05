import type { ConflictDetail, ConflictFeedItem } from '@/types/game';
import { card } from './shared';

export default function FeedCard({ conflict, feed }: { conflict: ConflictDetail; feed: ConflictFeedItem[] }) {
    const nameOf = (side: 'attacker' | 'defender') => (side === 'attacker' ? conflict.attacker.name : conflict.defender.name);
    const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    return (
        <div className={card}>
            <h2 className="text-lg font-semibold">Battle feed</h2>
            {feed.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Nothing has happened yet.</p>
            ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                    {feed.map((e) => (
                        <li key={e.id} className="flex items-start justify-between gap-3">
                            {e.kind === 'down' && e.side ? (
                                <span className={e.side === 'attacker' ? 'text-red-300' : 'text-sky-300'}>
                                    💀 {e.character_name ?? 'Someone'} ({nameOf(e.side)}) was knocked out
                                </span>
                            ) : e.kind === 'fight' && e.side ? (
                                <span className={e.side === 'attacker' ? 'text-red-300' : 'text-sky-300'}>
                                    ⚔ {e.character_name ?? 'Someone'} ({nameOf(e.side)}) hit the enemy
                                    {e.attacker_lost + e.defender_lost > 0 ? ` and took out ${e.attacker_lost + e.defender_lost} 🪖` : ''}
                                </span>
                            ) : (
                                <span className="text-slate-300">
                                    💥 Clash:{' '}
                                    <span className="text-red-300">
                                        {conflict.attacker.name} lost {e.attacker_lost}
                                    </span>
                                    ,{' '}
                                    <span className="text-sky-300">
                                        {conflict.defender.name} lost {e.defender_lost}
                                    </span>
                                </span>
                            )}
                            <span className="shrink-0 font-mono text-xs text-slate-500">{time(e.created_at)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}