import { useQuery } from '@tanstack/react-query';
import {
    Ban,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleDollarSign,
    Search,
    ShieldCheck,
    UserRound,
    UsersRound,
    WalletCards,
    X,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
    useBanAdminUser,
    useCreditAdminUserWallet,
    useUnbanAdminUser,
} from '../../../Hooks/adminSynchronization';
import { adminAPI } from '../../../Library/api';
import { useUserSession } from '../../../Hooks/useUser';

interface AdminUserOrder {
    id: string;
    reference: string;
    status: string;
    createdAt: string;
    rider: { name: string } | null;
}

interface AdminUser {
    id: string;
    name: string | null;
    email: string | null;
    role: string;
    banned: boolean | null;
    banReason: string | null;
    walletBalance: number;
    currency: string;
    orderCount: number;
    recentOrders: AdminUserOrder[];
}

interface AdminUsersResponse {
    users: AdminUser[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}

type UserAction =
    | { kind: 'credit'; user: AdminUser }
    | { kind: 'ban'; user: AdminUser }
    | null;

const formatCurrency = (amount: number) =>
    `KSh ${Number(amount).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

export default function AdminUsers() {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [action, setAction] = useState<UserAction>(null);
    const [amount, setAmount] = useState('');
    const [reason, setReason] = useState('');
    const { data: currentUser } = useUserSession();
    const creditWallet = useCreditAdminUserWallet();
    const banUser = useBanAdminUser();
    const unbanUser = useUnbanAdminUser();
    const {
        data,
        isPending,
        isFetching,
        isError,
        error,
    } = useQuery({
        queryKey: ['admin-users', page, search],
        queryFn: async () => {
            const response = await adminAPI.get<{
                data: AdminUsersResponse;
            }>('/admin/users', {
                params: { page, limit: 10, search: search.trim() || undefined },
            });
            return response.data.data;
        },
    });

    const users = data?.users ?? [];
    const pagination = data?.pagination;

    const closeAction = () => {
        setAction(null);
        setAmount('');
        setReason('');
    };

    const submitCredit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (action?.kind !== 'credit') return;
        creditWallet.mutate(
            {
                userId: action.user.id,
                amount: Number(amount),
                reason: reason.trim(),
            },
            { onSuccess: closeAction }
        );
    };

    const submitBan = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (action?.kind !== 'ban') return;
        banUser.mutate(
            { userId: action.user.id, reason: reason.trim() },
            { onSuccess: closeAction }
        );
    };

    return (
        <section className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <div className="mb-1 flex items-center gap-2 text-xs font-bold tracking-widest text-emerald-700 uppercase">
                        <ShieldCheck className="h-4 w-4" />
                        Account administration
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-slate-900">
                        User Management
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Review customer accounts, wallet balances, orders, and
                        recent riders.
                    </p>
                </div>
                <div className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 shadow-sm sm:self-auto">
                    <UsersRound className="h-4 w-4 text-emerald-700" />
                    {pagination?.total ?? 0} accounts
                    {isFetching && (
                        <span className="text-xs font-medium text-slate-400">
                            Updating…
                        </span>
                    )}
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
                    <div className="relative w-full sm:max-w-sm">
                        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="search"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            placeholder="Search name or email"
                            aria-label="Search users by name or email"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-3 pl-9 text-sm outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/15"
                        />
                    </div>
                    <p className="text-xs font-medium text-slate-500">
                        Wallet credits require a reason and are added to the
                        user’s transaction history.
                    </p>
                </div>

                {isPending ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        Loading user accounts…
                    </div>
                ) : isError ? (
                    <div className="p-8 text-center text-sm text-rose-700">
                        {error instanceof Error
                            ? error.message
                            : 'Unable to load users.'}
                    </div>
                ) : users.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        No users match this search.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[980px] text-left">
                            <thead className="bg-slate-50 text-[10px] font-black tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-4 py-3">User</th>
                                    <th className="px-4 py-3">Wallet</th>
                                    <th className="px-4 py-3">Orders</th>
                                    <th className="px-4 py-3">Recent riders</th>
                                    <th className="px-4 py-3">Account</th>
                                    <th className="px-4 py-3 text-right">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {users.map((user) => {
                                    const riders = Array.from(
                                        new Set(
                                            user.recentOrders.flatMap((order) =>
                                                order.rider
                                                    ? [order.rider.name]
                                                    : []
                                            )
                                        )
                                    );
                                    const isPrivileged =
                                        user.role === 'admin' ||
                                        user.id === currentUser?.id;

                                    return (
                                        <tr
                                            key={user.id}
                                            className="align-top transition-colors hover:bg-slate-50/70"
                                        >
                                            <td className="max-w-64 px-4 py-4">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-800">
                                                        <UserRound className="h-4 w-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="truncate font-bold text-slate-900">
                                                            {user.name ||
                                                                'Unnamed user'}
                                                        </div>
                                                        <div className="truncate text-xs text-slate-500">
                                                            {user.email ||
                                                                'No email'}
                                                        </div>
                                                        <div className="mt-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                                                            {user.role}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 font-bold text-slate-900">
                                                {formatCurrency(
                                                    user.walletBalance
                                                )}
                                                <div className="text-[10px] font-semibold text-slate-400">
                                                    {user.currency}
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 font-bold text-slate-800">
                                                {user.orderCount}
                                            </td>
                                            <td className="max-w-52 px-4 py-4 text-xs text-slate-600">
                                                {riders.length > 0
                                                    ? riders.join(', ')
                                                    : 'No rider assigned'}
                                            </td>
                                            <td className="px-4 py-4">
                                                {user.banned ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-black tracking-wide text-rose-700 uppercase">
                                                        <Ban className="h-3 w-3" />
                                                        Banned
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black tracking-wide text-emerald-800 uppercase">
                                                        <Check className="h-3 w-3" />
                                                        Active
                                                    </span>
                                                )}
                                                {user.banned && user.banReason && (
                                                    <p
                                                        className="mt-1 max-w-40 truncate text-[11px] text-rose-700"
                                                        title={user.banReason}
                                                    >
                                                        {user.banReason}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setReason('');
                                                            setAmount('');
                                                            setAction({
                                                                kind: 'credit',
                                                                user,
                                                            });
                                                        }}
                                                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                                                    >
                                                        <CircleDollarSign className="h-3.5 w-3.5" />
                                                        Credit
                                                    </button>
                                                    {user.banned ? (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                isPrivileged ||
                                                                unbanUser.isPending
                                                            }
                                                            onClick={() =>
                                                                unbanUser.mutate(
                                                                    {
                                                                        userId: user.id,
                                                                    }
                                                                )
                                                            }
                                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                        >
                                                            <ShieldCheck className="h-3.5 w-3.5" />
                                                            Unban
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                isPrivileged
                                                            }
                                                            onClick={() => {
                                                                setReason('');
                                                                setAction({
                                                                    kind: 'ban',
                                                                    user,
                                                                });
                                                            }}
                                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                        >
                                                            <Ban className="h-3.5 w-3.5" />
                                                            Ban
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                    <span className="text-xs font-medium text-slate-500">
                        Page {pagination?.page ?? page} of{' '}
                        {Math.max(1, pagination?.totalPages ?? 1)}
                    </span>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={page <= 1 || isFetching}
                            onClick={() => setPage((current) => current - 1)}
                            className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label="Previous page"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            disabled={
                                isFetching ||
                                page >= (pagination?.totalPages ?? 1)
                            }
                            onClick={() => setPage((current) => current + 1)}
                            className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            aria-label="Next page"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>

            {action && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeAction();
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-user-action-title"
                        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-start justify-between border-b border-slate-100 p-5">
                            <div>
                                <h3
                                    id="admin-user-action-title"
                                    className="text-lg font-black text-slate-900"
                                >
                                    {action.kind === 'credit'
                                        ? 'Credit user wallet'
                                        : 'Ban user account'}
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    {action.user.name || action.user.email}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeAction}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                aria-label="Close dialog"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form
                            onSubmit={
                                action.kind === 'credit'
                                    ? submitCredit
                                    : submitBan
                            }
                            className="space-y-4 p-5"
                        >
                            {action.kind === 'credit' ? (
                                <>
                                    <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                                        Amount (KES)
                                        <span className="relative block">
                                            <WalletCards className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                required
                                                value={amount}
                                                onChange={(event) =>
                                                    setAmount(event.target.value)
                                                }
                                                placeholder="e.g. 500"
                                                className="w-full rounded-xl border border-slate-200 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                                            />
                                        </span>
                                    </label>
                                    <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                                        Reason for credit
                                        <textarea
                                            required
                                            maxLength={500}
                                            rows={3}
                                            value={reason}
                                            onChange={(event) =>
                                                setReason(event.target.value)
                                            }
                                            placeholder="Explain why this wallet is being credited"
                                            className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                                        />
                                    </label>
                                    <p className="text-xs text-slate-500">
                                        The user will see “Credited by platform”
                                        and this reason in wallet history.
                                    </p>
                                </>
                            ) : (
                                <>
                                    <div className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800">
                                        This blocks the user from signing in and
                                        ends their active sessions.
                                    </div>
                                    <label className="block space-y-1.5 text-xs font-bold text-slate-700">
                                        Ban reason
                                        <textarea
                                            required
                                            maxLength={500}
                                            rows={3}
                                            value={reason}
                                            onChange={(event) =>
                                                setReason(event.target.value)
                                            }
                                            placeholder="Explain why this account is being banned"
                                            className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
                                        />
                                    </label>
                                </>
                            )}
                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={closeAction}
                                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        creditWallet.isPending ||
                                        banUser.isPending
                                    }
                                    className={`rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-60 ${
                                        action.kind === 'credit'
                                            ? 'bg-emerald-700 hover:bg-emerald-800'
                                            : 'bg-rose-600 hover:bg-rose-700'
                                    }`}
                                >
                                    {creditWallet.isPending ||
                                    banUser.isPending
                                        ? 'Saving…'
                                        : action.kind === 'credit'
                                          ? 'Credit wallet'
                                          : 'Ban account'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
}
