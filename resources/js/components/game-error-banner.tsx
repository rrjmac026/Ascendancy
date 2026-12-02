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

    // Fixed to the screen, so it is visible wherever the page is scrolled.
    return (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3">
            <div
                role="alert"
                className="pointer-events-auto flex w-full max-w-xl items-start justify-between gap-4 rounded-lg border border-red-800 bg-red-950/95 px-4 py-3 text-sm text-red-100 shadow-2xl backdrop-blur"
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
        </div>
    );
}