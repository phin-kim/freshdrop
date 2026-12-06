import {
    BarChart3,
    Home,
    LifeBuoy,
    Menu,
    Package,
    ShieldCheck,
    ShoppingBag,
    Store,
    Truck,
    UsersRound,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';

import AdminAnalytics from '../Components/Pages/Admin/AdminAnalytics';
import AdminProductCatalog from '../Components/Pages/Admin/AdminInventory';
import AdminOrders from '../Components/Pages/Admin/AdminOrders';
import AdminRiders from '../Components/Pages/Admin/AdminRiders';
import AdminTickets from '../Components/Pages/Admin/AdminTickets';
import AdminUsers from '../Components/Pages/Admin/AdminUsers';
import { useUserSession } from '../Hooks/useUser';

export type AdminSection =
    | 'inventory'
    | 'merchants'
    | 'orders'
    | 'riders'
    | 'analytics'
    | 'tickets'
    | 'users';

const adminSections = [
    { id: 'inventory', label: 'Produce Inventory', icon: Package },
    { id: 'merchants', label: 'Merchants & Farms', icon: Store },
    { id: 'orders', label: 'Customer Orders', icon: ShoppingBag },
    { id: 'riders', label: 'Courier Fleet', icon: Truck },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'tickets', label: 'Support Tickets', icon: LifeBuoy },
    { id: 'users', label: 'User Management', icon: UsersRound },
] satisfies {
    id: AdminSection;
    label: string;
    icon: typeof Package;
}[];

const sectionDescriptions: Record<AdminSection, string> = {
    inventory: 'Manage the FreshDrop produce catalog and stock availability.',
    merchants: 'Review merchant and farm operations.',
    orders: 'Monitor customer orders and delivery assignments.',
    riders: 'Manage the courier fleet and rider accounts.',
    analytics: 'Review platform performance and operational reports.',
    tickets: 'Respond to customer support requests.',
    users: 'Review customer accounts, wallet balances, orders, and access.',
};

export default function Admin() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const { data: user, isPending } = useUserSession();

    const requestedSection = searchParams.get('section') as AdminSection | null;
    const activeSection = adminSections.some(
        (section) => section.id === requestedSection
    )
        ? requestedSection!
        : 'inventory';
    const activeLabel =
        adminSections.find((section) => section.id === activeSection)?.label ??
        'Produce Inventory';

    const handleSelectSection = (section: AdminSection) => {
        setSearchParams({ section });
        setIsMobileMenuOpen(false);
    };

    if (isPending) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
                Loading admin workspace…
            </div>
        );
    }
    if (user?.role !== 'admin') {
        return <Navigate to="/" replace />;
    }

    return (
        <div
            id="admin-main-page"
            className="min-h-screen bg-slate-100 text-slate-900 md:flex"
        >
            {isMobileMenuOpen && (
                <button
                    type="button"
                    aria-label="Close admin navigation"
                    className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            <aside
                className={`group fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-x-hidden bg-[#171b18] text-white shadow-2xl transition-[width,transform] duration-300 md:w-16 md:shrink-0 md:translate-x-0 md:shadow-none md:focus-within:w-64 md:hover:w-64 ${
                    isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5 md:justify-center md:px-0 md:group-focus-within:justify-between md:group-focus-within:px-4 md:group-hover:justify-between md:group-hover:px-4">
                    <Link
                        to="/"
                        className="flex items-center gap-3 md:gap-0 md:group-focus-within:gap-3 md:group-hover:gap-3"
                        onClick={() => setIsMobileMenuOpen(false)}
                    >
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-950/30">
                            <ShieldCheck className="h-5 w-5" />
                        </span>
                        <span className="md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-all md:duration-300 md:group-focus-within:max-w-xs md:group-focus-within:opacity-100 md:group-hover:max-w-xs md:group-hover:opacity-100">
                            <span className="block text-base font-black tracking-tight">
                                FreshDrop
                            </span>
                            <span className="block text-[10px] font-bold tracking-[0.18em] text-emerald-400 uppercase">
                                Admin console
                            </span>
                        </span>
                    </Link>
                    <button
                        type="button"
                        aria-label="Close admin navigation"
                        className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white md:hidden"
                        onClick={() => setIsMobileMenuOpen(false)}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <nav
                    aria-label="Admin sections"
                    className="flex-1 space-y-1 overflow-x-hidden overflow-y-auto px-3 py-6"
                >
                    <p className="max-w-xs overflow-hidden px-3 pb-3 text-[10px] font-black tracking-[0.16em] whitespace-nowrap text-slate-500 uppercase md:max-w-0 md:opacity-0 md:transition-all md:duration-300 md:group-focus-within:max-w-xs md:group-focus-within:opacity-100 md:group-hover:max-w-xs md:group-hover:opacity-100">
                        Operations
                    </p>
                    {adminSections.map(({ id, label, icon: Icon }) => {
                        const isActive = activeSection === id;
                        return (
                            <button
                                key={id}
                                type="button"
                                title={label}
                                onClick={() =>
                                    handleSelectSection(id as AdminSection)
                                }
                                aria-current={isActive ? 'page' : undefined}
                                className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${
                                    isActive
                                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/30'
                                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                                }`}
                            >
                                <Icon
                                    className={`h-[18px] w-[18px] shrink-0 ${
                                        isActive
                                            ? 'text-white'
                                            : 'text-slate-400 group-hover:text-emerald-300'
                                    }`}
                                />
                                <span className="flex-1 overflow-hidden whitespace-nowrap md:max-w-0 md:opacity-0 md:transition-all md:duration-300 md:group-focus-within:max-w-xs md:group-focus-within:opacity-100 md:group-hover:max-w-xs md:group-hover:opacity-100">
                                    {label}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                <div className="shrink-0 border-t border-white/10 p-4 md:px-2 md:group-focus-within:px-4 md:group-hover:px-4">
                    <div className="mb-4 flex min-w-0 items-center gap-3 md:justify-center md:group-focus-within:justify-start md:group-hover:justify-start">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-900 text-sm font-black text-emerald-100">
                            {user.image ? (
                                <img
                                    src={user.image}
                                    alt=""
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                user.name?.slice(0, 1).toUpperCase() || 'A'
                            )}
                        </div>
                        <div className="min-w-0 overflow-hidden whitespace-nowrap md:max-w-0 md:opacity-0 md:transition-all md:duration-300 md:group-focus-within:max-w-xs md:group-focus-within:opacity-100 md:group-hover:max-w-xs md:group-hover:opacity-100">
                            <p className="truncate text-sm font-bold text-white">
                                {user.name || 'Administrator'}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                                {user.email}
                            </p>
                        </div>
                    </div>
                    <Link
                        to="/"
                        title="Return to customer store"
                        className="flex items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white md:justify-center md:gap-0 md:px-0 md:group-focus-within:justify-start md:group-focus-within:gap-3 md:group-focus-within:px-3 md:group-hover:justify-start md:group-hover:gap-3 md:group-hover:px-3"
                    >
                        <Home className="h-4 w-4" />
                        <span className="whitespace-nowrap md:max-w-0 md:overflow-hidden md:opacity-0 md:transition-all md:duration-300 md:group-focus-within:max-w-xs md:group-focus-within:opacity-100 md:group-hover:max-w-xs md:group-hover:opacity-100">
                            Return to customer store
                        </span>
                    </Link>
                </div>
            </aside>

            <div className="flex min-h-screen min-w-0 flex-1 flex-col md:pl-16">
                <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            aria-label="Open admin navigation"
                            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden"
                            onClick={() => setIsMobileMenuOpen(true)}
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        <div className="min-w-0">
                            <p className="truncate text-[10px] font-black tracking-[0.14em] text-emerald-700 uppercase">
                                FreshDrop / Admin
                            </p>
                            <p className="truncate text-sm font-extrabold text-slate-900">
                                {activeLabel}
                            </p>
                        </div>
                    </div>
                    <div className="ml-3 flex shrink-0 items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[10px] font-black tracking-wide text-emerald-800 uppercase">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Admin session
                    </div>
                </header>

                <main className="w-full flex-1 p-4 sm:p-6 lg:p-8">
                    <div className="mx-auto w-full max-w-[1600px]">
                        <div className="mb-6">
                            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                                {activeLabel}
                            </h1>
                            <p className="mt-1 text-sm text-slate-500">
                                {sectionDescriptions[activeSection]}
                            </p>
                        </div>

                        <div className="transition-all duration-200">
                            {activeSection === 'inventory' && (
                                <AdminProductCatalog />
                            )}
                            {activeSection === 'riders' && <AdminRiders />}
                            {activeSection === 'orders' && <AdminOrders />}
                            {activeSection === 'analytics' && (
                                <AdminAnalytics />
                            )}
                            {activeSection === 'tickets' && <AdminTickets />}
                            {activeSection === 'users' && <AdminUsers />}
                            {activeSection === 'merchants' && (
                                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 shadow-sm">
                                    Merchant and farm management is not
                                    available yet.
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
