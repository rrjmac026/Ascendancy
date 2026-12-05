import { Head, router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import BattleArena from '@/components/battle-arena-3d';
import type { ConflictDetail, ConflictFeedItem } from '@/types/game';

type Props = {
    conflict: ConflictDetail;
    feed: ConflictFeedItem[];
    my_side: 'attacker' | 'defender' | null;
};

export default function ConflictBattle({ conflict, feed, my_side }: Props) {
    const done = conflict.phase === 'resolved';
    const scope = usePage().url.includes('scope=all') ? '?scope=all' : '';

    useEffect(() => {
        if (done) return;
        const id = setInterval(() => router.reload({ only: ['conflict', 'feed'] }), conflict.phase === 'active' ? 3000 : 8000);
        return () => clearInterval(id);
    }, [done, conflict.phase]);

    return (
        <>
            <Head title="Battle Arena" />
            <div className="fixed inset-0 z-50">
                <BattleArena
                    conflict={conflict}
                    feed={feed}
                    active={conflict.phase === 'active'}
                    mySide={my_side}
                    backHref={`/conflicts/${conflict.id}${scope}`}
                />
            </div>
        </>
    );
}