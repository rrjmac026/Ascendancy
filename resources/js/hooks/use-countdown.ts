import { useEffect, useState } from 'react';

/** Counts down once per second from the server-provided value. The server stays the authority. */
export function useCountdown(initialSeconds: number): number {
    const [remaining, setRemaining] = useState(initialSeconds);

    useEffect(() => {
        setRemaining(initialSeconds);
    }, [initialSeconds]);

    useEffect(() => {
        const timer = setInterval(() => {
            setRemaining((s) => Math.max(0, s - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    return remaining;
}