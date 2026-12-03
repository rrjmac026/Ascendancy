import type { MapLocation } from '@/types/game';

/** Icon for a buyable building, picked from its type and name. */
export function propertyIcon(l: Pick<MapLocation, 'type' | 'name'>): string {
    if (l.type === 'home') return '🏠';
    if (/dock|port|crane|terminal|marina|lighthouse|harbor/i.test(l.name)) return '⚓';
    if (/warehouse|depot|shipping/i.test(l.name)) return '📦';
    if (l.type === 'market') return '🛒';
    if (l.type === 'training') return '🏋️';
    if (l.type === 'workplace') return '🏭';
    return '🏢';
}