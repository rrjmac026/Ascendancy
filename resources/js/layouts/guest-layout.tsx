import { Head, Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';

type Props = PropsWithChildren<{
    title: string;
    subtitle?: string;
}>;

export default function GuestLayout({ title, subtitle, children }: Props) {
    return (
        <>
            <Head title={title} />
            <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-10 text-slate-100">
                <Link href="/" className="mb-8 text-3xl font-bold tracking-[0.25em] text-amber-400">
                    ASCENDANCY
                </Link>

                <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
                    <h1 className="text-xl font-semibold">{title}</h1>
                    {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
                    <div className="mt-6">{children}</div>
                </div>
            </div>
        </>
    );
}