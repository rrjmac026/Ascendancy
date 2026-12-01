/**
 * Sensitive actions (transfers, purchases) send an Idempotency-Key header.
 * Same key = the server treats it as the same request and never applies it twice.
 */
export function newIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function idempotencyHeaders(key: string): Record<string, string> {
    return { 'Idempotency-Key': key };
}