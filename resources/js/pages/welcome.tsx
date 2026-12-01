import { Head, Link, usePage } from '@inertiajs/react';

type SharedProps = {
    auth: {
        user: { id: number; name: string; email: string } | null;
    };
};

export default function Welcome() {
    const { auth } = usePage<SharedProps>().props;

    return (
        <>
            <Head title="Welcome" />
            <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-slate-100">
                <h1 className="text-5xl font-bold tracking-[0.25em] text-amber-400">ASCENDANCY</h1>
                <p className="mt-4 max-w-md text-slate-400">
                    A persistent society simulation. Everyone starts somewhere. The world keeps going while you are away.
                </p>

                <div className="mt-8 flex gap-3">
                    {auth.user ? (
                        <Link
                            href="/dashboard"
                            className="rounded-md bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                        >
                            Go to dashboard
                        </Link>
                    ) : (
                        <>
                            <Link
                                href="/register"
                                className="rounded-md bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
                            >
                                Register
                            </Link>
                            <Link
                                href="/login"
                                className="rounded-md border border-slate-700 px-5 py-2 text-sm font-semibold hover:bg-slate-800"
                            >
                                Log in
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}