export const card = 'rounded-xl border border-slate-800 bg-slate-900 p-5';
export const field = 'mt-1 w-28 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-amber-400';

export function formatLeft(total: number): string {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}