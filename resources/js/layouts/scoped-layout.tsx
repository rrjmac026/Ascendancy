import type { PropsWithChildren } from 'react';
import SceneFrame, { type Npc, type Place } from '@/components/scene-frame';
import GameLayout from '@/layouts/game-layout';
import PublicLayout from '@/layouts/public-layout';

type Scene = { place: Place; npc: Npc; line: string };

/** 'all' = public page opened from the map (scene if given), 'mine' = personal page with the sidebar. */
export default function ScopedLayout({
    scope,
    title,
    scene,
    children,
}: PropsWithChildren<{ scope: 'mine' | 'all'; title: string; scene?: Scene }>) {
    if (scope !== 'all') return <GameLayout title={title}>{children}</GameLayout>;

    if (scene) {
        return (
            <SceneFrame title={title} place={scene.place} npc={scene.npc} line={scene.line}>
                {children}
            </SceneFrame>
        );
    }

    return <PublicLayout title={title}>{children}</PublicLayout>;
}