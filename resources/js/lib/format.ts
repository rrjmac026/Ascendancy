/** Money is stored in minor units (50000 = 500.00). */
export function formatMoney(minorUnits: number): string {
    const value = (minorUnits / 100).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    return `ASD ${value}`;
}

/**
 * "12.5" -> 1250. Returns null when the text is not a valid amount.
 * Parsed from text on purpose, so no floating-point rounding is involved.
 */
export function parseMoney(input: string): number | null {
    const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim());

    if (!match) {
        return null;
    }

    const whole = parseInt(match[1], 10);
    const fraction = parseInt((match[2] ?? '').padEnd(2, '0'), 10);
    const minor = whole * 100 + fraction;

    return Number.isSafeInteger(minor) ? minor : null;
}

/** 125 -> "02:05", 3725 -> "1:02:05" */
export function formatDuration(totalSeconds: number): string {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(s / 3600);
    const minutes = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const seconds = String(s % 60).padStart(2, '0');

    return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

export function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString();
}