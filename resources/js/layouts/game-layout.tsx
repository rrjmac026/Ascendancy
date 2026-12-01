import { Head, Link, router, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';

type SharedProps = {
    name: string;
    auth: {
        user: { id: number; name: string; email: string } | null;
    };
    flash: { status: string | null };
    errors: Record<string, string>;
};

type Props = PropsWithChildren<{
    title: string;
}>;

const NAV = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/jobs', label: 'Jobs' },
    { href: '/activities', label: 'Activities' },
    { href: '/shops', label: 'Shops' },
    { href: '/wallet', label: 'Wallet' },
];

export default function GameLayout({ title, children }: Props) {
    const { auth, flash, errors } = usePage<SharedProps>().props;
    const { url } = usePage();

    function logout() {
        router.post('/logout');
    }

    return (
        <>
            <Head title={title} />
            <div className="min-h-screen bg-slate-950 text-slate-100">
                <header className="border-b border-slate-800 bg-slate-900">
                    <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
                        <div className="flex items-center gap-8">
                            <Link href="/dashboard" className="text-lg font-bold tracking-[0.25em] text-amber-400">
                                ASCENDANCY
                            </Link>

                            <nav className="hidden gap-1 sm:flex">
                                {NAV.map((item) => {
                                    const active = url.startsWith(item.href);

                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            className={`rounded-md px-3 py-1 text-sm ${
                                                active
                                                    ? 'bg-slate-800 text-amber-400'
                                                    : 'text-slate-300 hover:bg-slate-800'
                                            }`}
                                        >
                                            {item.label}
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>

                        <div className="flex items-center gap-4 text-sm">
                            <span className="text-slate-400">{auth.user?.name}</span>
                            <button
                                type="button"
                                onClick={logout}
                                className="rounded-md border border-slate-700 px-3 py-1 text-slate-200 hover:bg-slate-800"
                            >
                                Log out
                            </button>
                        </div>
                    </div>

                    <nav className="flex flex-wrap gap-1 border-t border-slate-800 px-4 py-2 sm:hidden">
                        {NAV.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`rounded-md px-3 py-1 text-sm ${
                                    url.startsWith(item.href) ? 'bg-slate-800 text-amber-400' : 'text-slate-300'
                                }`}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>
                </header>

                <main className="mx-auto max-w-5xl px-4 py-8">
                    {flash?.status && (
                        <div className="mb-6 rounded-md border border-emerald-700 bg-emerald-950 px-4 py-3 text-sm text-emerald-200">
                            {flash.status}
                        </div>
                    )}
                    {errors?.game && (
                        <div className="mb-6 rounded-md border border-red-700 bg-red-950 px-4 py-3 text-sm text-red-200">
                            {errors.game}
                        </div>
                    )}

                    {children}
                </main>
            </div>
        </>
    );
}