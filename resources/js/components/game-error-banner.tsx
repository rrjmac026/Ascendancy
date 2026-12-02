import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';

type SharedProps = {
    flash?: { status?: string | null; error?: string | null };
};

export default function GameErrorBanner() {
    const { flash } = usePage<SharedProps>().props;
    const message = flash?.error ?? null;
    const [dismissed, setDismissed] = useState<string | null>(null);

    // Show again if a new error arrives, even with identical text.
    useEffect(() => {
        setDismissed(null);
    }, [message, flash]);

    if (!message || dismissed === message) {
        return null;
    }

    return (
        <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-lg border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-200"
        >
            <span>{message}</span>
            <button
                type="button"
                onClick={() => setDismissed(message)}
                className="text-red-300 hover:text-red-100"
                aria-label="Dismiss"
            >
                ✕
            </button>
        </div>
    );
}