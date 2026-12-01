import { Link } from '@inertiajs/react';
import GameLayout from '@/layouts/game-layout';
import type { Shop } from '@/types/game';
import SceneFrame from '@/components/scene-frame';

type Props = {
    shops: Shop[];
};

export default function Shops({ shops }: Props) {
    return (
       <SceneFrame
            title="Shops"
            place="shops"
            npc={{ name: 'Ms. Adaeze', icon: '👩‍💼' }}
            line="Everyone starts somewhere. Pick a position and I'll set you up."
        >
            <h1 className="text-2xl font-semibold">Shops</h1>

            {shops.length === 0 ? (
                <p className="mt-6 text-sm text-slate-400">No shops are open right now.</p>
            ) : (
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                    {shops.map((shop) => (
                        <Link
                            key={shop.slug}
                            href={`/shops/${shop.slug}`}
                            className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-amber-500"
                        >
                            <h2 className="font-semibold">{shop.name}</h2>
                            {shop.location && <p className="text-xs text-slate-500">{shop.location}</p>}
                            {shop.description && <p className="mt-2 text-sm text-slate-400">{shop.description}</p>}
                            <p className="mt-3 text-xs text-slate-500">{shop.items?.length ?? 0} items for sale</p>
                        </Link>
                    ))}
                </div>
            )}
        </SceneFrame>
    );
}