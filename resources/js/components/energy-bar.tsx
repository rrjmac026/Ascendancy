type Props = {
    energy: number;
    max: number;
    size?: 'sm' | 'lg';
    showValue?: boolean;
    className?: string;
};

/** Ten-block glowing energy gauge, shared by the sidebar and the dashboard. */
export default function EnergyBar({ energy, max, size = 'sm', showValue = true, className = '' }: Props) {
    const lit = max > 0 ? Math.round(Math.min(1, energy / max) * 10) : 0;

    return (
        <div
            role="meter"
            aria-label="Energy"
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={energy}
            className={`flex items-center gap-2 ${className}`}
        >
            <span aria-hidden className={size === 'lg' ? 'text-xl' : 'text-sm'}>⚡</span>
            <div className="flex flex-1 gap-0.5">
                {Array.from({ length: 10 }, (_, i) => (
                    <i
                        key={i}
                        className={`flex-1 rounded-sm transition-colors ${size === 'lg' ? 'h-4' : 'h-2.5'} ${
                            i < lit ? 'bg-amber-400 shadow-[0_0_8px_rgba(255,169,10,0.7)]' : 'bg-slate-700/70'
                        }`}
                    />
                ))}
            </div>
            {showValue && (
                <span className="font-mono text-xs tabular-nums text-slate-300">
                    {energy}/{max}
                </span>
            )}
        </div>
    );
}